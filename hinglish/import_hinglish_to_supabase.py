#!/usr/bin/env python3
"""Safe, paginated importer for Walk with LORD IRVHIN Natural Hinglish.

Dry-run is the default. Pass --apply to write rows.
Reads credentials only from environment variables; never reads or prints .env.
"""
import argparse
import json
import os
import sys
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

EXPECTED_ROWS = 31104
EXPECTED_BOOKS = 66
EXPECTED_CHAPTERS = 1189
SCRIPT_CODE = "hinglish-natural"


def request_json(base, key, path, method="GET", payload=None, prefer=None, start=None, end=None):
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer
    if start is not None and end is not None:
        headers["Range-Unit"] = "items"
        headers["Range"] = f"{start}-{end}"
    data = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = Request(base.rstrip("/") + "/rest/v1/" + path, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=90) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else None
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", "replace")[:1200]
        raise RuntimeError(f"Supabase API error {exc.code}: {detail}") from exc
    except URLError as exc:
        raise RuntimeError(f"Could not reach Supabase: {exc}") from exc


def get_all(base, key, path, page_size=1000):
    rows = []
    start = 0
    while True:
        page = request_json(base, key, path, start=start, end=start + page_size - 1) or []
        if not isinstance(page, list):
            raise RuntimeError(f"Expected a list from Supabase for {path}.")
        rows.extend(page)
        if len(page) < page_size:
            break
        start += page_size
    return rows


def load_jsonl(path):
    rows = []
    with open(path, "r", encoding="utf-8") as handle:
        for line_no, line in enumerate(handle, 1):
            if not line.strip():
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as exc:
                raise RuntimeError(f"Invalid JSON on line {line_no}: {exc}") from exc
    return rows


def main():
    parser = argparse.ArgumentParser(description="Import IRVHIN Natural Hinglish (dry-run by default).")
    parser.add_argument("--input", required=True, help="Path to hindi-hinglish-release-candidate-v1.jsonl")
    parser.add_argument("--apply", action="store_true", help="Actually upsert records. Without this flag, no writes occur.")
    parser.add_argument("--batch-size", type=int, default=300)
    args = parser.parse_args()

    if not 1 <= args.batch_size <= 500:
        sys.exit("Batch size must be between 1 and 500.")

    base = os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL")
    key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not base or not key:
        sys.exit("Missing SUPABASE_URL (or VITE_SUPABASE_URL) and server-only SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) environment variables.")

    rows = load_jsonl(args.input)
    if len(rows) != EXPECTED_ROWS:
        sys.exit(f"Expected {EXPECTED_ROWS:,} rows; found {len(rows):,}. No writes performed.")

    seen = set()
    books_in_file = set()
    chapters_in_file = set()
    for index, row in enumerate(rows, 1):
        if row.get("version_code") != "IRVHIN" or row.get("script") != SCRIPT_CODE:
            sys.exit(f"Unexpected edition/script at JSONL record {index}. No writes performed.")
        required = ("book_code", "chapter_number", "verse_number", "verse_text_hinglish", "source_text_sha256")
        if any(row.get(field) in (None, "") for field in required):
            sys.exit(f"Missing required field at JSONL record {index}. No writes performed.")
        pos = (row["book_code"], int(row["chapter_number"]), int(row["verse_number"]))
        if pos in seen:
            sys.exit(f"Duplicate verse position {pos}. No writes performed.")
        seen.add(pos)
        books_in_file.add(row["book_code"])
        chapters_in_file.add((row["book_code"], int(row["chapter_number"])))
        if any("\u0900" <= ch <= "\u097f" for ch in row["verse_text_hinglish"]):
            sys.exit(f"Devanagari character found in Hinglish record {index}. No writes performed.")

    if len(books_in_file) != EXPECTED_BOOKS or len(chapters_in_file) != EXPECTED_CHAPTERS:
        sys.exit(f"Unexpected coverage: {len(books_in_file)} books, {len(chapters_in_file)} chapters. No writes performed.")

    versions = request_json(base, key, "bible_versions?code=eq.IRVHIN&select=id,language_code,is_published") or []
    if len(versions) != 1:
        sys.exit("Could not resolve exactly one IRVHIN version. No writes performed.")
    version = versions[0]
    if version.get("language_code") != "hi":
        sys.exit("IRVHIN language_code is not 'hi'. No writes performed.")
    if version.get("is_published") is not False:
        sys.exit("Safety stop: IRVHIN is published. This importer only targets the unpublished review edition.")

    books = get_all(base, key, "bible_books?select=id,stable_code&order=stable_code")
    book_ids = {book["stable_code"]: book["id"] for book in books}
    chapters = get_all(base, key, "bible_chapters?select=id,book_id,chapter_number&order=book_id,chapter_number")
    chapter_ids = {(chapter["book_id"], int(chapter["chapter_number"])): chapter["id"] for chapter in chapters}

    missing_books = sorted(books_in_file - set(book_ids))
    if missing_books:
        sys.exit(f"Missing book mappings: {missing_books[:20]}. No writes performed.")

    payload = []
    missing_chapters = []
    for row in rows:
        book_id = book_ids[row["book_code"]]
        chapter_id = chapter_ids.get((book_id, int(row["chapter_number"])))
        if not chapter_id:
            missing_chapters.append((row["book_code"], row["chapter_number"]))
            continue
        payload.append({
            "version_id": version["id"],
            "chapter_id": chapter_id,
            "verse_number": int(row["verse_number"]),
            "script_code": SCRIPT_CODE,
            "verse_text": row["verse_text_hinglish"],
            "source_text_sha256": row["source_text_sha256"],
        })
    if missing_chapters:
        sys.exit(f"Missing chapter mappings: {missing_chapters[:20]}. No writes performed.")

    if len(payload) != EXPECTED_ROWS:
        sys.exit(f"Mapped {len(payload):,} rows, expected {EXPECTED_ROWS:,}. No writes performed.")

    print("PRE-IMPORT VALIDATION PASSED")
    print(f"Edition: IRVHIN (unpublished; {version['id']})")
    print(f"Books in file: {len(books_in_file)}")
    print(f"Chapters in file: {len(chapters_in_file)}")
    print(f"Verse records: {len(payload):,}")
    print("Duplicate positions: 0")
    print("Missing book/chapter mappings: 0")
    print("Remaining Devanagari in Hinglish: 0")
    print("Target table: bible_verse_transliterations")
    if not args.apply:
        print("DRY RUN ONLY — no Supabase writes were performed.")
        print("After reviewing this output, rerun with --apply to upsert the records.")
        return

    for start in range(0, len(payload), args.batch_size):
        batch = payload[start:start + args.batch_size]
        request_json(
            base, key,
            "bible_verse_transliterations?on_conflict=version_id,chapter_id,verse_number,script_code",
            method="POST", payload=batch,
            prefer="resolution=merge-duplicates,return=minimal",
        )
        print(f"Upserted {min(start + len(batch), len(payload)):,}/{len(payload):,}")
        time.sleep(0.05)

    print("IMPORT COMPLETE. Original Hindi verses, WEBU, and publication settings were not changed.")


if __name__ == "__main__":
    main()
