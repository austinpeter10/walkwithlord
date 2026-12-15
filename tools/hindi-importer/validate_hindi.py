#!/usr/bin/env python3
"""Walk with LORD — IRV Hindi USFM validator and staging exporter.

This milestone is intentionally DRY-RUN ONLY. It never connects to Supabase.
It preserves verse bridges as one record and strips explanatory USFM notes
from reader-facing verse text while retaining source marker metadata.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path

EXPECTED_SHA256 = "94793c35e1b42e3f7a02c03ab7863234a9cf3e19b6610f61d1fa9104266a25e3"
EXPECTED_BOOKS = 66
EXPECTED_CHAPTERS = 1189
EXPECTED_VERSES = 31104

# USFM character styles whose contents are editorial markup, not Scripture.
# Footnotes and cross-reference blocks are removed as complete spans.
NOTE_BLOCKS = [
    re.compile(r"\\f\s.*?\\f\*", re.S),
    re.compile(r"\\x\s.*?\\x\*", re.S),
]
INLINE_MARKERS = re.compile(
    r"\\\+?[A-Za-z][A-Za-z0-9-]*\*?"
)
VERSE_LABEL = re.compile(r"^(\d+)(?:-(\d+))?$")

def clean_verse(raw: str) -> str:
    text = raw
    for pattern in NOTE_BLOCKS:
        text = pattern.sub(" ", text)
    # Remove source's cross-reference display blocks (e.g. \bdit ... \bdit*).
    text = re.sub(r"\\bdit\b.*?\\bdit\*", " ", text, flags=re.S)
    # Remove remaining USFM paragraph/character markers, preserving visible words.
    text = INLINE_MARKERS.sub(" ", text)
    text = text.replace("~", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text

def parse_book(filename: str, source: str) -> dict:
    code_match = re.search(r"^\\id\s+([A-Z0-9]{3})\b", source, re.M)
    code = code_match.group(1) if code_match else None
    toc2 = re.search(r"^\\toc2\s+(.+?)\s*$", source, re.M)
    toc3 = re.search(r"^\\toc3\s+(.+?)\s*$", source, re.M)
    title = toc2.group(1).strip() if toc2 else (toc3.group(1).strip() if toc3 else code or filename)

    chapters = []
    verses = []
    issues = []
    current_chapter = None
    seen_verse_keys = set()
    lines = source.splitlines()

    for line_no, line in enumerate(lines, 1):
        chapter_match = re.match(r"^\\c\s+(\d+)\s*$", line.strip())
        if chapter_match:
            current_chapter = int(chapter_match.group(1))
            chapters.append(current_chapter)
            continue

        verse_match = re.match(r"^\\v\s+(\S+)\s*(.*)$", line)
        if verse_match:
            label = verse_match.group(1)
            raw_text = verse_match.group(2)
            if current_chapter is None:
                issues.append(f"Line {line_no}: verse marker appears before a chapter")
                continue
            label_match = VERSE_LABEL.match(label)
            if not label_match:
                issues.append(f"Line {line_no}: unsupported verse label {label!r}")
                continue
            start = int(label_match.group(1))
            end = int(label_match.group(2) or start)
            if end < start:
                issues.append(f"Line {line_no}: verse range ends before it starts ({label})")
                continue
            key = (current_chapter, start)
            if key in seen_verse_keys:
                issues.append(f"Line {line_no}: duplicate verse start {current_chapter}:{start}")
            seen_verse_keys.add(key)
            verse_text = clean_verse(raw_text)
            if not verse_text:
                issues.append(f"Line {line_no}: empty Scripture text at {current_chapter}:{label}")
            verses.append({
                "chapter_number": current_chapter,
                "verse_number": start,
                "verse_end_number": end,
                "source_verse_label": label,
                "verse_text": verse_text,
                "source_line": line_no,
            })

    if not code:
        issues.append("Missing or invalid \\id marker")
    if not chapters:
        issues.append("No chapter markers")
    if len(chapters) != len(set(chapters)):
        issues.append("Duplicate chapter markers")
    if chapters and chapters != list(range(1, max(chapters) + 1)):
        issues.append("Chapter sequence is not continuous from 1")
    if not verses:
        issues.append("No verse records parsed")

    return {
        "code": code, "name": title,
        "abbreviation": toc3.group(1).strip() if toc3 else "",
        "chapters": chapters, "verses": verses, "issues": issues,
    }

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--zip", required=True, help="Path to original hin2017 USFM ZIP")
    ap.add_argument("--out", default="hindi-import-output")
    ap.add_argument("--allow-hash-mismatch", action="store_true",
                    help="Allow a different archive hash for diagnostic dry-runs only")
    args = ap.parse_args()

    src = Path(args.zip)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    if not src.is_file():
        ap.error(f"Archive not found: {src}")

    digest = hashlib.sha256(src.read_bytes()).hexdigest()
    hash_ok = digest == EXPECTED_SHA256
    parsed = []
    archive_names = []

    try:
        with zipfile.ZipFile(src) as zf:
            archive_names = zf.namelist()
            usfm_files = [n for n in archive_names if n.lower().endswith(".usfm")]
            for name in usfm_files:
                parsed.append(parse_book(name, zf.read(name).decode("utf-8-sig", errors="replace")))
    except zipfile.BadZipFile:
        print("ERROR: source is not a valid ZIP archive", file=sys.stderr)
        return 2

    issues = []
    if not hash_ok and not args.allow_hash_mismatch:
        issues.append(f"Archive SHA-256 mismatch: expected {EXPECTED_SHA256}, got {digest}")

    codes = [b["code"] for b in parsed if b["code"]]
    duplicates = sorted(c for c, count in Counter(codes).items() if count > 1)
    if duplicates:
        issues.append("Duplicate book codes: " + ", ".join(duplicates))
    if len(parsed) != EXPECTED_BOOKS:
        issues.append(f"Expected {EXPECTED_BOOKS} USFM files, found {len(parsed)}")
    if len(set(codes)) != EXPECTED_BOOKS:
        issues.append(f"Expected {EXPECTED_BOOKS} unique book IDs, found {len(set(codes))}")

    all_chapters = []
    all_verses = []
    for book in parsed:
        issues.extend(f"{book['code'] or book['name']}: {issue}" for issue in book["issues"])
        for chapter in book["chapters"]:
            all_chapters.append({"book_code": book["code"], "chapter_number": chapter})
        for verse in book["verses"]:
            all_verses.append({"book_code": book["code"], **verse})

    if len(all_chapters) != EXPECTED_CHAPTERS:
        issues.append(f"Expected {EXPECTED_CHAPTERS} chapter markers, found {len(all_chapters)}")
    if len(all_verses) != EXPECTED_VERSES:
        issues.append(f"Expected {EXPECTED_VERSES} verse records, found {len(all_verses)}")

    # Validate source catalogue codes against the 66 IDs established from this archive.
    code_set = set(codes)
    if len(code_set) != 66:
        issues.append(f"Source catalogue contains {len(code_set)} unique book IDs, not 66")

    report = {
        "source_archive": src.name,
        "source_sha256": digest,
        "expected_sha256": EXPECTED_SHA256,
        "edition_code": "IRVHIN",
        "edition": "Indian Revised Version (IRV) Hindi - 2019",
        "language_code": "hi",
        "source_url": "https://ebible.org/details.php?id=hin2017",
        "license": "CC BY-SA 4.0",
        "copyright_holder": "Bridge Connectivity Solutions",
        "book_files": len(parsed),
        "unique_book_codes": len(code_set),
        "chapter_markers": len(all_chapters),
        "verse_records_parsed": len(all_verses),
        "verse_ranges": sum(1 for v in all_verses if v["verse_end_number"] > v["verse_number"]),
        "empty_verse_texts": sum(1 for v in all_verses if not v["verse_text"]),
        "issues_count": len(issues),
        "validation_passed": len(issues) == 0,
        "database_written": False,
        "published": False,
        "notes": [
            "This tool is dry-run only and has no Supabase connection or write mode.",
            "Verse bridges are represented as one source unit using verse_number=start and verse_end_number=end.",
            "Footnotes and cross-reference display blocks are excluded from reader-facing verse_text.",
            "Source archive SHA-256 is checked; detached PGP signature is not independently verified.",
            "Structural validation is not a theological review or full USFM conformance certification.",
            "Existing shared book and chapter catalogues are not modified by this tool."
        ],
    }

    (out / "hindi-validation-report.json").write_text(
        json.dumps({"summary": report, "issues": issues}, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )
    with (out / "hindi-books.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=["stable_code", "name_hi", "abbreviation_hi"])
        writer.writeheader()
        for b in sorted(parsed, key=lambda x: x["code"] or ""):
            writer.writerow({
                "stable_code": b["code"],
                "name_hi": b["name"],
                "abbreviation_hi": b["abbreviation"],
            })

    (out / "hindi-staging-chapters.json").write_text(
        json.dumps(all_chapters, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (out / "hindi-staging-verses.json").write_text(
        json.dumps(all_verses, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(json.dumps(report, ensure_ascii=False, indent=2))
    if issues:
        print("\nValidation issues:", file=sys.stderr)
        for issue in issues:
            print(f"- {issue}", file=sys.stderr)
        return 1
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
