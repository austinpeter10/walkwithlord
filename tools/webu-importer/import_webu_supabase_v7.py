#!/usr/bin/env python3
"""
Walk with LORD — WEBU Supabase importer v7.

Safe defaults:
  * Local validation only unless --import-to-supabase is supplied.
  * --test-connection performs read-only checks only.
  * Never publishes the WEBU version, verses, or source markers.
  * Imports Strong's annotations against WEBU verse IDs only.
  * Uses repeat-safe PostgREST upserts and stable pagination.

Python 3.10+; standard library only.
Keep SUPABASE_SECRET_KEY in this trusted local shell only. Never use VITE_.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

EXPECTED = {
    "books": 81,
    "chapters": 1402,
    "verses": 38029,
    "markers": 29,
    "strongs": 683872,
}
EXPECTED_ARCHIVE_SHA256 = "157e0349fe3c1d74b09f9fb2b4de1eb86122ed6610658d5e2056fb304c901b04"
PAGE_SIZE = 1000
RETRYABLE = {429, 500, 502, 503, 504}


def read_json(path: Path):
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def api_request(url, key, method="GET", payload=None, headers=None, timeout=180, retries=4):
    body = None if payload is None else json.dumps(
        payload, ensure_ascii=False, separators=(",", ":")
    ).encode("utf-8")
    request_headers = {
        "apikey": key,
        "Content-Type": "application/json",
        "User-Agent": "WalkWithLord-WEBU-Importer/7.0",
    }
    # sb_secret_* is an opaque API key, not a JWT. Legacy service-role JWTs
    # require the Bearer header as well.
    if key.startswith("eyJ"):
        request_headers["Authorization"] = f"Bearer {key}"
    if headers:
        request_headers.update(headers)

    for attempt in range(retries + 1):
        req = Request(url, data=body, headers=request_headers, method=method)
        try:
            with urlopen(req, timeout=timeout) as response:
                return response.read().decode("utf-8"), dict(response.headers)
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            if exc.code in RETRYABLE and attempt < retries:
                time.sleep(min(2 ** attempt, 15))
                continue
            raise RuntimeError(f"Supabase HTTP {exc.code}: {detail}") from exc
        except URLError as exc:
            if attempt < retries:
                time.sleep(min(2 ** attempt, 15))
                continue
            raise RuntimeError(f"Could not reach Supabase: {exc}") from exc
    raise RuntimeError("Request failed after retries.")


def table_url(base, table, query=""):
    return f"{base}/rest/v1/{table}" + (f"?{query}" if query else "")


def paged_rows(base, key, table, select, filters="", page_size=PAGE_SIZE):
    """Read all matching rows with explicit Range pagination and stable ordering."""
    rows, offset = [], 0
    while True:
        query = f"select={quote(select, safe=',:*()')}"
        if filters:
            query += "&" + filters
        # All tables queried here expose an id column.
        query += "&order=id.asc"
        body, _ = api_request(
            table_url(base, table, query), key,
            headers={
                "Range-Unit": "items",
                "Range": f"{offset}-{offset + page_size - 1}",
            },
        )
        batch = json.loads(body or "[]")
        if not isinstance(batch, list):
            raise RuntimeError(f"Unexpected response while reading {table}.")
        rows.extend(batch)
        if len(batch) < page_size:
            break
        offset += len(batch)
    return rows


def exact_count(base, key, table, filters=""):
    query = "select=*"
    if filters:
        query += "&" + filters
    _, headers = api_request(
        table_url(base, table, query), key, method="HEAD",
        headers={
            "Prefer": "count=exact",
            "Range-Unit": "items",
            "Range": "0-0",
        },
    )
    content_range = next(
        (v for k, v in headers.items() if k.lower() == "content-range"), None
    )
    if not content_range or "/" not in content_range:
        raise RuntimeError(f"Exact count unavailable for {table}: {content_range!r}")
    total = content_range.rsplit("/", 1)[1]
    if total == "*":
        raise RuntimeError(f"Supabase returned an unknown count for {table}.")
    return int(total)


def upsert_batches(base, key, table, rows, conflict, batch_size, label):
    total = len(rows)
    for start in range(0, total, batch_size):
        batch = rows[start:start + batch_size]
        query = f"on_conflict={quote(conflict, safe=',')}"
        api_request(
            table_url(base, table, query), key, method="POST", payload=batch,
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )
        done = min(start + len(batch), total)
        print(f"{label}: {done:,}/{total:,}", flush=True)


def validate_inputs(args):
    paths = {
        "books": Path(args.books),
        "chapters": Path(args.chapters),
        "verses": Path(args.verses),
        "markers": Path(args.markers),
        "strongs": Path(args.strongs),
        "report": Path(args.report),
        "strongs_report": Path(args.strongs_report),
    }
    for label, path in paths.items():
        if not path.is_file():
            raise SystemExit(f"STOP: {label} file not found: {path}")

    report = read_json(paths["report"])
    summary = report.get("summary", {})
    if summary.get("edition") != "World English Bible Updated (WEBU)":
        raise SystemExit("STOP: main validation report is not for WEBU.")
    if summary.get("validation_passed") is not True or summary.get("issues_count") != 0:
        raise SystemExit("STOP: main validation report is not clean.")
    if summary.get("published") is not False:
        raise SystemExit("STOP: validation report does not affirm unpublished state.")
    if summary.get("source_sha256") != EXPECTED_ARCHIVE_SHA256:
        raise SystemExit("STOP: source archive checksum in report does not match expected archive.")

    strong_report = read_json(paths["strongs_report"])
    if strong_report.get("comparison_passed") is not True:
        raise SystemExit("STOP: Strong's comparison report did not pass.")
    for field in (
        "source_annotations_with_importer_continuation_rules",
        "sidecar_annotations",
        "exact_record_matches",
    ):
        if strong_report.get(field) != EXPECTED["strongs"]:
            raise SystemExit(f"STOP: Strong's report field {field} is not {EXPECTED['strongs']}.")
    if (strong_report.get("missing_records_count") != 0
            or strong_report.get("extra_records_count") != 0
            or strong_report.get("duplicate_sidecar_positions_count") != 0):
        raise SystemExit("STOP: Strong's comparison reports missing, extra, or duplicate records.")

    with paths["books"].open("r", encoding="utf-8-sig", newline="") as f:
        books = list(csv.DictReader(f))
    chapters = read_json(paths["chapters"])
    verses = read_json(paths["verses"])
    markers = read_json(paths["markers"])
    strongs = read_json(paths["strongs"])

    actual = {
        "books": len(books), "chapters": len(chapters), "verses": len(verses),
        "markers": len(markers), "strongs": len(strongs),
    }
    for name, expected in EXPECTED.items():
        if actual[name] != expected:
            raise SystemExit(
                f"STOP: {name} file has {actual[name]:,}; expected {expected:,}."
            )

    required_book_fields = {"stable_code", "name_en", "testament", "display_order"}
    if not books or not required_book_fields.issubset(books[0]):
        raise SystemExit("STOP: books CSV headers do not match the confirmed schema.")
    if any(not b.get(k) for b in books for k in required_book_fields):
        raise SystemExit("STOP: books CSV contains an empty required field.")
    book_codes = {b["stable_code"] for b in books}
    if len(book_codes) != EXPECTED["books"]:
        raise SystemExit("STOP: duplicate or missing stable book codes.")
    if any(b["testament"] not in {"old", "new", "other"} for b in books):
        raise SystemExit("STOP: unsupported testament value in books CSV.")

    chapter_keys = set()
    for c in chapters:
        key = (c["book_code"], int(c["chapter_number"]))
        if key[0] not in book_codes or key[1] < 1 or key in chapter_keys:
            raise SystemExit(f"STOP: invalid/duplicate chapter record: {key}")
        chapter_keys.add(key)

    verse_keys = set()
    verse_key_to_row = {}
    for v in verses:
        key = (v["book_code"], int(v["chapter_number"]), str(v["source_verse_label"]))
        start, end = int(v["verse_number"]), int(v["verse_end_number"])
        if key[0] not in book_codes or (key[0], key[1]) not in chapter_keys:
            raise SystemExit(f"STOP: verse references unknown book/chapter: {key}")
        if key in verse_keys or start < 1 or end < start or not v.get("verse_text"):
            raise SystemExit(f"STOP: duplicate or invalid verse record: {key}")
        # Source labels are retained exactly; numeric range must agree with label.
        label = key[2]
        try:
            parts = label.split("-", 1)
            label_start = int(parts[0])
            label_end = int(parts[1]) if len(parts) == 2 else label_start
        except ValueError:
            raise SystemExit(f"STOP: unsupported source verse label: {label!r}")
        if (label_start, label_end) != (start, end):
            raise SystemExit(f"STOP: verse range disagrees with source label: {key}")
        verse_keys.add(key)
        verse_key_to_row[key] = v

    marker_keys = set()
    allowed_marker_types = {
        "omitted_by_source_note", "source_variant_note", "other_source_marker"
    }
    for m in markers:
        key = (m["book_code"], int(m["chapter_number"]), str(m["source_verse_label"]))
        if (m["book_code"], int(m["chapter_number"])) not in chapter_keys:
            raise SystemExit(f"STOP: marker references unknown chapter: {key}")
        if key in marker_keys or m.get("marker_type") not in allowed_marker_types or not m.get("source_note"):
            raise SystemExit(f"STOP: duplicate or invalid source marker: {key}")
        marker_keys.add(key)

    annotation_positions = set()
    for a in strongs:
        key = (a["book_code"], int(a["chapter_number"]), str(a["source_verse_label"]))
        pos = key + (int(a["annotation_order"]),)
        if key not in verse_keys:
            raise SystemExit(f"STOP: Strong's annotation has no exact WEBU verse: {key}")
        if pos in annotation_positions:
            raise SystemExit(f"STOP: duplicate Strong's annotation position: {pos}")
        annotation_positions.add(pos)
        identifier = a.get("identifier", "")
        if (not identifier.startswith(("H", "G"))
                or not identifier[1:].isdigit()
                or not a.get("attached_word")
                or int(a["annotation_order"]) < 1):
            raise SystemExit(f"STOP: invalid Strong's annotation: {pos}")

    # Ensure every staged verse's book/chapter pair is represented, and report
    # that no extra staged chapter keys are silently ignored.
    if len(chapter_keys) != EXPECTED["chapters"]:
        raise SystemExit("STOP: chapter key count mismatch.")

    return paths, books, chapters, verses, markers, strongs, verse_keys, actual


def connect_and_check(base, key):
    rows = paged_rows(base, key, "bible_versions", "id,code,is_published",
                      filters="code=eq.WEBU", page_size=10)
    if len(rows) != 1:
        raise SystemExit("STOP: expected exactly one WEBU version row.")
    if rows[0].get("is_published") is not False:
        raise SystemExit("STOP: WEBU is published; importer refuses to proceed.")
    # Read-only permission smoke tests for every table used by the importer.
    probes = {
        "bible_books": "id,stable_code",
        "bible_chapters": "id,book_id,chapter_number",
        "bible_verses": "id,version_id,chapter_id,verse_number,verse_end_number,source_verse_label,is_published",
        "bible_verse_source_markers": "id,version_id,chapter_id,source_verse_label,is_published",
        "bible_verse_strongs": "verse_id,annotation_order,attached_word,strong_identifier,source_verse_label",
    }
    for table, fields in probes.items():
        api_request(table_url(base, table, f"select={quote(fields, safe=',:*()')}&limit=1"), key)
        print(f"Read access OK: {table}")
    print("WEBU version found and remains unpublished.")
    return rows[0]["id"]


def count_strongs_for_verse_ids(base, key, verse_ids, chunk_size=150):
    """Count only annotations attached to the WEBU verse IDs, in bounded URL chunks."""
    total = 0
    for start in range(0, len(verse_ids), chunk_size):
        chunk = verse_ids[start:start + chunk_size]
        in_values = ",".join(chunk)
        filters = "verse_id=in.(" + in_values + ")"
        total += exact_count(base, key, "bible_verse_strongs", filters=filters)
    return total


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--books", required=True)
    parser.add_argument("--chapters", required=True)
    parser.add_argument("--verses", required=True)
    parser.add_argument("--markers", required=True)
    parser.add_argument("--strongs", required=True)
    parser.add_argument("--report", required=True)
    parser.add_argument("--strongs-report", required=True)
    parser.add_argument("--batch-size", type=int, default=250)
    parser.add_argument("--test-connection", action="store_true",
                        help="Perform read-only Supabase connection and table access checks.")
    parser.add_argument("--import-to-supabase", action="store_true",
                        help="Explicitly write validated staging data to Supabase.")
    args = parser.parse_args()

    if not 1 <= args.batch_size <= 500:
        parser.error("--batch-size must be between 1 and 500.")
    if args.test_connection and args.import_to_supabase:
        parser.error("Use --test-connection and --import-to-supabase in separate runs.")

    paths, books, chapters, verses, markers, strongs, verse_keys, actual = validate_inputs(args)

    print("LOCAL PREFLIGHT PASSED")
    print(json.dumps(actual, indent=2))
    print("Main validation report: PASS")
    print("Strong's exact comparison report: PASS")
    print("WEBU publication target: false")

    if not args.test_connection and not args.import_to_supabase:
        print("\nDRY RUN ONLY — no network calls and no database writes.")
        return

    base = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
    if not base.startswith("https://") or not key:
        raise SystemExit(
            "STOP: set SUPABASE_URL and SUPABASE_SECRET_KEY in this PowerShell session. "
            "Do not put secrets in VITE_ variables, frontend code, GitHub, or the ZIP."
        )

    version_id = connect_and_check(base, key)
    if args.test_connection:
        print("\nREAD-ONLY CONNECTION TEST PASSED. No database rows were modified.")
        return

    # 1. Book catalogue
    print("\nSTEP 1/8 — Upsert book catalogue")
    book_payload = [{
        "stable_code": b["stable_code"],
        "name_en": b["name_en"],
        "abbreviation": b["stable_code"],
        "testament": b["testament"],
        "display_order": int(b["display_order"]),
    } for b in books]
    upsert_batches(base, key, "bible_books", book_payload, "stable_code",
                   args.batch_size, "Books")

    # 2. Resolve stable book IDs
    print("\nSTEP 2/8 — Resolve book IDs")
    book_rows = paged_rows(base, key, "bible_books", "id,stable_code")
    book_ids = {r["stable_code"]: r["id"] for r in book_rows}
    if not set(b["stable_code"] for b in books).issubset(book_ids):
        raise SystemExit("STOP: one or more WEBU book IDs could not be resolved.")

    # 3. Upsert shared chapter structure
    print("\nSTEP 3/8 — Upsert chapters")
    chapter_payload = [{
        "book_id": book_ids[c["book_code"]],
        "chapter_number": int(c["chapter_number"]),
    } for c in chapters]
    upsert_batches(base, key, "bible_chapters", chapter_payload,
                   "book_id,chapter_number", args.batch_size, "Chapters")

    # 4. Resolve chapter IDs
    print("\nSTEP 4/8 — Resolve chapter IDs")
    chapter_rows = paged_rows(base, key, "bible_chapters", "id,book_id,chapter_number")
    chapter_ids = {(r["book_id"], int(r["chapter_number"])): r["id"] for r in chapter_rows}
    needed_chapters = {
        (book_ids[c["book_code"]], int(c["chapter_number"])) for c in chapters
    }
    if not needed_chapters.issubset(chapter_ids):
        raise SystemExit("STOP: one or more chapter IDs could not be resolved.")

    # 5. Upsert WEBU verses, explicitly unpublished
    print("\nSTEP 5/8 — Upsert WEBU verses (unpublished)")
    verse_payload = [{
        "version_id": version_id,
        "chapter_id": chapter_ids[(book_ids[v["book_code"]], int(v["chapter_number"]))],
        "verse_number": int(v["verse_number"]),
        "verse_end_number": int(v["verse_end_number"]),
        "verse_text": v["verse_text"],
        "source_verse_label": v["source_verse_label"],
        "is_published": False,
    } for v in verses]
    upsert_batches(base, key, "bible_verses", verse_payload,
                   "version_id,chapter_id,verse_number", args.batch_size, "Verses")

    # 6. Resolve WEBU verse IDs by exact source key
    print("\nSTEP 6/8 — Resolve WEBU verse IDs")
    verse_rows = paged_rows(
        base, key, "bible_verses",
        "id,chapter_id,verse_number,source_verse_label,is_published",
        filters=f"version_id=eq.{version_id}",
    )
    chapter_id_to_key = {
        chapter_ids[(book_ids[c["book_code"]], int(c["chapter_number"]))]:
        (c["book_code"], int(c["chapter_number"]))
        for c in chapters
    }
    verse_ids = {}
    for row in verse_rows:
        if row.get("is_published") is not False:
            raise SystemExit("STOP: found a published WEBU verse; refusing to continue.")
        chapter_key = chapter_id_to_key.get(row["chapter_id"])
        if chapter_key is None:
            continue
        key_tuple = (chapter_key[0], chapter_key[1], str(row.get("source_verse_label")))
        if key_tuple in verse_ids:
            raise SystemExit(f"STOP: duplicate database WEBU source verse key: {key_tuple}")
        verse_ids[key_tuple] = row["id"]

    missing = verse_keys - set(verse_ids)
    if missing:
        raise SystemExit(
            f"STOP: {len(missing):,} staged verses missing after upsert; "
            f"examples: {list(sorted(missing))[:5]}"
        )
    if len(verse_ids) != EXPECTED["verses"]:
        raise SystemExit(
            f"STOP: database contains {len(verse_ids):,} WEBU verse rows; "
            f"expected exactly {EXPECTED['verses']:,}. Investigate extras before continuing."
        )

    # 7. Source markers
    print("\nSTEP 7/8 — Upsert source markers (unpublished)")
    marker_payload = [{
        "version_id": version_id,
        "chapter_id": chapter_ids[(book_ids[m["book_code"]], int(m["chapter_number"]))],
        "source_verse_label": m["source_verse_label"],
        "marker_type": m["marker_type"],
        "source_note": m["source_note"],
        "is_published": False,
    } for m in markers]
    upsert_batches(base, key, "bible_verse_source_markers", marker_payload,
                   "version_id,chapter_id,source_verse_label",
                   args.batch_size, "Source markers")

    # 8. Strong's annotations, with schema-confirmed column names and unique index.
    print("\nSTEP 8/8 — Upsert Strong's annotations")
    strong_payload = []
    for annotation in strongs:
        source_key = (
            annotation["book_code"], int(annotation["chapter_number"]),
            str(annotation["source_verse_label"])
        )
        strong_payload.append({
            "verse_id": verse_ids[source_key],
            "annotation_order": int(annotation["annotation_order"]),
            "attached_word": annotation["attached_word"],
            "strong_identifier": annotation["identifier"],
            "source_verse_label": annotation["source_verse_label"],
        })
    upsert_batches(base, key, "bible_verse_strongs", strong_payload,
                   "verse_id,annotation_order", args.batch_size, "Strong's")

    # Exact counts: WEBU verses and WEBU-only Strong's rows, not global Strong's total.
    final_books = exact_count(base, key, "bible_books",
                              filters="stable_code=in.(" + ",".join(b["stable_code"] for b in books) + ")")
    final_chapters = exact_count(
        base, key, "bible_chapters",
        filters="book_id=in.(" + ",".join(book_ids[b["stable_code"]] for b in books) + ")"
    )
    final_verses = exact_count(base, key, "bible_verses", filters=f"version_id=eq.{version_id}")
    final_markers = exact_count(
        base, key, "bible_verse_source_markers", filters=f"version_id=eq.{version_id}"
    )
    webu_verse_ids = [verse_ids[k] for k in sorted(verse_ids)]
    final_strongs = count_strongs_for_verse_ids(base, key, webu_verse_ids)

    observed = {
        "books": final_books, "chapters": final_chapters,
        "verses": final_verses, "markers": final_markers, "strongs": final_strongs,
    }
    for name, expected in EXPECTED.items():
        if observed[name] != expected:
            raise SystemExit(
                f"POST-IMPORT VERIFICATION FAILED: {name}={observed[name]:,}; "
                f"expected {expected:,}. WEBU remains unpublished."
            )

    # Final publication guard.
    version_check = paged_rows(
        base, key, "bible_versions", "id,code,is_published",
        filters="code=eq.WEBU", page_size=10,
    )
    if len(version_check) != 1 or version_check[0].get("is_published") is not False:
        raise SystemExit("POST-IMPORT SAFETY CHECK FAILED: WEBU publication state changed.")

    print("\nIMPORT AND DATABASE COUNT VERIFICATION PASSED.")
    print(json.dumps(observed, indent=2))
    print("WEBU version is still unpublished.")
    print("No publication action was performed.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nInterrupted. Re-run after reviewing database state; upserts use stable conflict keys.",
              file=sys.stderr)
        sys.exit(130)
    except Exception as exc:
        print(f"\nERROR: {exc}", file=sys.stderr)
        sys.exit(1)
