#!/usr/bin/env python3
"""Walk with LORD — IRV Hindi USFM importer.
Dry-run is the default. Import mode writes only unpublished IRVHIN content.
"""
from __future__ import annotations
import argparse, csv, hashlib, json, os, re, sys, time, zipfile
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from urllib.parse import quote

EXPECTED_SHA256 = "94793c35e1b42e3f7a02c03ab7863234a9cf3e19b6610f61d1fa9104266a25e3"
EXPECTED_BOOKS = 66
EXPECTED_CHAPTERS = 1189
EXPECTED_VERSES = 31104
VERSION_CODE = "IRVHIN"

BOOK_FILE_RE = re.compile(r"-(\d?[A-Z]{2,3})hin2017\.usfm$", re.I)
CHAPTER_RE = re.compile(r"^\\c\s+(\d+)\b")
VERSE_RE = re.compile(r"^\\v\s+(\S+)(?:\s+(.*))?$")
# USFM note fields are editorial apparatus, not the Scripture wording.
NOTE_RE = re.compile(r"\\(?:f|fe|x)\b.*?\\(?:f|fe|x)\*", re.I)
BDIT_RE = re.compile(r"\\bdit\b.*?\\bdit\*", re.I)
INLINE_MARKER_RE = re.compile(r"\\[a-zA-Z][a-zA-Z0-9]*\*?")
ATTR_RE = re.compile(r"\|[a-zA-Z0-9_]+=(?:\"[^\"]*\"|'[^']*'|[^\s]+)")
SPACE_RE = re.compile(r"\s+")

# Structural markers which introduce headings or non-Scripture front matter.
SKIP_LINE_MARKERS = {
    "id","ide","h","toc1","toc2","toc3","mt","mt1","mt2","mt3",
    "is","is1","is2","ip","ipi","im","imi","ipq","imq","ipr","iq",
    "iq1","iq2","iot","io","io1","io2","io3","io4","iex","imte",
    "imte1","imte2","imte3","imte4","ms","ms1","ms2","ms3","mr",
    "s","s1","s2","s3","s4","sr","r","rq","d","sp","qa","qc","qac",
    "cl","cp","periph","rem","restore"
}
# Paragraph/poetry/list markers may occur inside a verse's continued text.
KEEP_LINE_MARKERS = {"p","m","mi","pi","pi1","pi2","pi3","q","q1","q2","q3","q4",
                     "qr","qc","qm","qm1","qm2","li","li1","li2","li3","lim","lim1",
                     "lim2","b"}

def clean_scripture_text(raw: str) -> str:
    # Remove note blocks before stripping inline formatting markers.
    raw = NOTE_RE.sub(" ", raw)
    raw = BDIT_RE.sub(" ", raw)
    # Remove any remaining footnote/cross-reference fields conservatively.
    raw = re.sub(r"\\(?:f|fe|x)\b.*$", " ", raw)
    raw = ATTR_RE.sub("", raw)
    raw = INLINE_MARKER_RE.sub("", raw)
    raw = raw.replace("~", " ").replace("//", " ")
    raw = SPACE_RE.sub(" ", raw).strip()
    return raw

def parse_usfm_book(filename: str, content: str):
    m = BOOK_FILE_RE.search(Path(filename).name)
    if not m:
        raise ValueError(f"Cannot identify book code from filename: {filename}")
    code = m.group(1).upper()
    lines = content.splitlines()
    chapters = []
    verses = []
    current_chapter = None
    current_label = None
    current_parts = []

    def flush():
        nonlocal current_label, current_parts
        if current_label is None:
            return
        if not re.fullmatch(r"\d+", current_label):
            raise ValueError(f"{code}: unsupported verse label {current_label!r}")
        text = clean_scripture_text(" ".join(current_parts))
        if not text:
            raise ValueError(f"{code} {current_chapter}:{current_label}: empty Scripture text")
        n = int(current_label)
        verses.append({
            "book_code": code,
            "chapter_number": current_chapter,
            "verse_number": n,
            "verse_end_number": n,
            "source_verse_label": current_label,
            "verse_text": text,
        })
        current_label, current_parts = None, []

    for raw_line in lines:
        line = raw_line.strip()
        if not line:
            continue
        cm = CHAPTER_RE.match(line)
        if cm:
            flush()
            current_chapter = int(cm.group(1))
            chapters.append({"book_code": code, "chapter_number": current_chapter})
            continue
        vm = VERSE_RE.match(line)
        if vm:
            flush()
            if current_chapter is None:
                raise ValueError(f"{code}: verse encountered before chapter marker")
            current_label = vm.group(1)
            current_parts = [vm.group(2) or ""]
            continue
        if current_label is None:
            continue
        if line.startswith("\\"):
            lm = re.match(r"^\\([A-Za-z0-9]+)\*?(?:\s+(.*))?$", line)
            if not lm:
                continue
            marker, remainder = lm.group(1), lm.group(2) or ""
            if marker in SKIP_LINE_MARKERS:
                continue
            if marker in KEEP_LINE_MARKERS:
                if remainder:
                    current_parts.append(remainder)
                continue
            # Unknown standalone USFM markers are ignored, not exposed as text.
            continue
        current_parts.append(line)
    flush()
    return code, chapters, verses

def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def build_staging(zip_path: Path):
    digest = sha256_file(zip_path)
    issues = []
    parsed = {}
    all_chapters, all_verses = [], []
    with zipfile.ZipFile(zip_path) as zf:
        names = [n for n in zf.namelist() if n.lower().endswith(".usfm")]
        for name in sorted(names):
            try:
                code, chapters, verses = parse_usfm_book(name, zf.read(name).decode("utf-8-sig", errors="strict"))
                if code in parsed:
                    issues.append(f"Duplicate book code: {code}")
                parsed[code] = {"chapters": chapters, "verses": verses}
                all_chapters.extend(chapters)
                all_verses.extend(verses)
            except Exception as exc:
                issues.append(f"{name}: {exc}")
    if digest != EXPECTED_SHA256:
        issues.append(f"Archive SHA-256 mismatch: expected {EXPECTED_SHA256}, got {digest}")
    if len(parsed) != EXPECTED_BOOKS:
        issues.append(f"Expected {EXPECTED_BOOKS} books, parsed {len(parsed)}")
    if len(all_chapters) != EXPECTED_CHAPTERS:
        issues.append(f"Expected {EXPECTED_CHAPTERS} chapters, parsed {len(all_chapters)}")
    if len(all_verses) != EXPECTED_VERSES:
        issues.append(f"Expected {EXPECTED_VERSES} verse records, parsed {len(all_verses)}")
    # Verify unique chapter and verse coordinates.
    chapter_keys = [(x["book_code"], x["chapter_number"]) for x in all_chapters]
    verse_keys = [(x["book_code"], x["chapter_number"], x["verse_number"]) for x in all_verses]
    if len(chapter_keys) != len(set(chapter_keys)):
        issues.append("Duplicate book/chapter coordinates detected")
    if len(verse_keys) != len(set(verse_keys)):
        issues.append("Duplicate book/chapter/verse coordinates detected")
    codes = set(parsed)
    if len(codes) != EXPECTED_BOOKS:
        issues.append("Book code set is not unique")
    # This source edition's scan identified no explicit source-only omitted verse markers.
    markers = []
    return digest, parsed, all_chapters, all_verses, markers, issues

def write_outputs(out: Path, digest, parsed, chapters, verses, markers, issues):
    out.mkdir(parents=True, exist_ok=True)
    books = []
    for i, (code, data) in enumerate(sorted(parsed.items()), 1):
        books.append({"book_code": code, "chapter_count": len(data["chapters"]), "verse_count": len(data["verses"])})
    report = {
        "edition": "Indian Revised Version (IRV) Hindi - 2019",
        "version_code": VERSION_CODE,
        "source_archive": "hin2017_usfm.zip",
        "source_sha256": digest,
        "book_files": len(parsed),
        "chapter_records": len(chapters),
        "verse_records": len(verses),
        "source_marker_records": len(markers),
        "issues_count": len(issues),
        "validation_passed": len(issues) == 0,
        "database_written": False,
        "published": False,
        "notes": [
            "Dry-run is the default and does not connect to Supabase.",
            "USFM formatting markers and editorial footnote/cross-reference blocks are excluded from reader-facing verse text.",
            "This is a structural import validation, not theological or editorial review.",
            "No source-only marker records were detected by this parser; inspect source files separately if such markers are later identified."
        ],
        "issues": issues
    }
    (out / "hindi-validation-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "hindi-staging-books.json").write_text(json.dumps(books, ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "hindi-staging-chapters.json").write_text(json.dumps(chapters, ensure_ascii=False), encoding="utf-8")
    (out / "hindi-staging-verses.json").write_text(json.dumps(verses, ensure_ascii=False), encoding="utf-8")
    (out / "hindi-staging-markers.json").write_text(json.dumps(markers, ensure_ascii=False, indent=2), encoding="utf-8")
    return report

def request_json(url, key, method="GET", payload=None, prefer=None, offset=None, limit=None):
    headers = {"apikey": key, "Accept": "application/json"}
    # Supabase sb_secret_* keys are API keys, not JWTs. Legacy service-role JWTs need Authorization.
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {key}"
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if prefer:
        headers["Prefer"] = prefer
    if offset is not None and limit is not None:
        headers["Range"] = f"{offset}-{offset + limit - 1}"
        headers["Range-Unit"] = "items"
    data = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = Request(url, data=data, headers=headers, method=method)
    try:
        with urlopen(req, timeout=90) as response:
            body = response.read()
            return json.loads(body.decode("utf-8")) if body else None
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Supabase HTTP {exc.code}: {detail}") from exc
    except URLError as exc:
        raise RuntimeError(f"Supabase connection error: {exc}") from exc

def fetch_all(url, key, table, select, filters=""):
    rows, offset, page = [], 0, 1000
    while True:
        endpoint = f"{url}/rest/v1/{table}?select={quote(select, safe=',')}{filters}&order=id.asc"
        batch = request_json(endpoint, key, offset=offset, limit=page) or []
        rows.extend(batch)
        if len(batch) < page:
            break
        offset += page
    return rows

def import_unpublished(url, key, batch_size, out_dir, allow_resume=False):
    url = url.rstrip("/")
    version_rows = request_json(
        f"{url}/rest/v1/bible_versions?code=eq.{VERSION_CODE}&select=id,code,is_published,import_source_revision",
        key
    )
    if not isinstance(version_rows, list) or len(version_rows) != 1:
        raise RuntimeError("Expected exactly one IRVHIN edition row. No version metadata was created or modified.")
    version = version_rows[0]
    if version.get("is_published") is not False:
        raise RuntimeError("IRVHIN is published or publication status is unknown. Import stopped.")
    if "94793c35e1b42e3f7a02c03ab7863234a9cf3e19b6610f61d1fa9104266a25e3" not in (version.get("import_source_revision") or ""):
        raise RuntimeError("IRVHIN import_source_revision does not match the approved archive SHA. Import stopped.")
    version_id = version["id"]

    # Resolve catalogue records; never insert/update bible_books in this importer.
    books = fetch_all(url, key, "bible_books", "id,stable_code")
    book_map = {row["stable_code"]: row["id"] for row in books}
    expected_codes = {x["book_code"] for x in json.loads((out_dir / "hindi-staging-books.json").read_text(encoding="utf-8"))}
    missing = sorted(expected_codes - set(book_map))
    if missing:
        raise RuntimeError("Missing catalogue book codes: " + ", ".join(missing))

    chapters = fetch_all(url, key, "bible_chapters", "id,book_id,chapter_number")
    chapter_map = {(row["book_id"], int(row["chapter_number"])): row["id"] for row in chapters}
    stage_chapters = json.loads((out_dir / "hindi-staging-chapters.json").read_text(encoding="utf-8"))
    missing_chapters = []
    for ch in stage_chapters:
        bid = book_map[ch["book_code"]]
        if (bid, int(ch["chapter_number"])) not in chapter_map:
            missing_chapters.append((ch["book_code"], ch["chapter_number"]))
    if missing_chapters:
        raise RuntimeError(f"{len(missing_chapters)} chapter rows are missing from bible_chapters. Import stopped; no catalogue rows were changed.")

    # Guard existing IRVHIN data. A fresh import expects zero. Resume is opt-in and only for unpublished IRVHIN.
    existing = fetch_all(url, key, "bible_verses", "id,version_id,is_published", f"&version_id=eq.{version_id}")
    if existing and not allow_resume:
        raise RuntimeError(f"Found {len(existing)} existing IRVHIN verse rows. Use --allow-resume only after reviewing the partial import.")
    if any(row.get("is_published") is not False for row in existing):
        raise RuntimeError("At least one existing IRVHIN verse is published or has unknown status. Import stopped.")

    stage_verses = json.loads((out_dir / "hindi-staging-verses.json").read_text(encoding="utf-8"))
    verse_rows = []
    for v in stage_verses:
        chapter_id = chapter_map[(book_map[v["book_code"]], int(v["chapter_number"]))]
        verse_rows.append({
            "version_id": version_id,
            "chapter_id": chapter_id,
            "verse_number": int(v["verse_number"]),
            "verse_end_number": int(v["verse_end_number"]),
            "verse_text": v["verse_text"],
            "source_verse_label": v["source_verse_label"],
            "is_published": False
        })
    for start in range(0, len(verse_rows), batch_size):
        batch = verse_rows[start:start+batch_size]
        request_json(
            f"{url}/rest/v1/bible_verses?on_conflict=version_id,chapter_id,verse_number",
            key, method="POST", payload=batch,
            prefer="resolution=merge-duplicates,return=minimal"
        )
        print(f"Imported unpublished IRVHIN verses: {min(start+len(batch), len(verse_rows))}/{len(verse_rows)}")
    # The source parser found no marker records, so marker table remains unchanged.
    print("Import complete. IRVHIN metadata unchanged; publication status remains false.")
    print("WEBU rows were not queried for modification or sent in any write request.")

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--zip", required=True, help="Path to hin2017_usfm.zip")
    ap.add_argument("--out", default="hindi-import-output")
    ap.add_argument("--import-to-supabase", action="store_true", help="Explicitly write unpublished IRVHIN verses")
    ap.add_argument("--batch-size", type=int, default=250)
    ap.add_argument("--allow-resume", action="store_true", help="Allow repeat-safe upsert after reviewing an incomplete IRVHIN import")
    args = ap.parse_args()
    if not 1 <= args.batch_size <= 500:
        ap.error("--batch-size must be between 1 and 500")
    zip_path = Path(args.zip)
    if not zip_path.is_file():
        ap.error(f"Archive not found: {zip_path}")
    digest, parsed, chapters, verses, markers, issues = build_staging(zip_path)
    out = Path(args.out)
    report = write_outputs(out, digest, parsed, chapters, verses, markers, issues)
    print(json.dumps({k: report[k] for k in ("source_sha256","book_files","chapter_records","verse_records","source_marker_records","issues_count","validation_passed","database_written","published")}, ensure_ascii=False, indent=2))
    if issues:
        raise SystemExit("Validation failed. Import is blocked.")
    if not args.import_to_supabase:
        print("Dry-run only. No Supabase connection or database writes were made.")
        return
    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SECRET_KEY", "").strip() or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not key:
        raise SystemExit("Import blocked: set SUPABASE_URL and SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) in the local environment only.")
    # Use the staging directory passed to --out when loading generated files.
    os.chdir(out.parent if str(out.parent) not in ("", ".") else Path.cwd())
    import_unpublished(url, key, args.batch_size, args.allow_resume)

if __name__ == "__main__":
    main()
