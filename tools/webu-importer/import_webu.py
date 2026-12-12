#!/usr/bin/env python3
"""Walk with LORD WEBU USFM importer v4. Dry-run is the default; publishing is never automatic."""
from __future__ import annotations
import argparse, csv, hashlib, json, os, re, sys, zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

BOOK_ORDER = [
"GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT","1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST","JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM","EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB","ZEP","HAG","ZEC","MAL",
"TOB","JDT","ESG","WIS","SIR","BAR","1MA","2MA","1ES","MAN","PS2","3MA","2ES","4MA","DAG",
"MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN","3JN","JUD","REV"]
TESTAMENT = {c: ("old" if i < 54 else "new") for i,c in enumerate(BOOK_ORDER)}

# Keep the visible words and punctuation; remove USFM character/notes markup and Strong's metadata.
def extract_strongs(s: str):
    """Extract Strong's identifiers from WEBU USFM word fields."""
    found = []
    # Canonical USFM word field: \w word|strong="H1234"\w*
    canonical = re.compile(r'\\w\s*(?P<word>[^\\|]+?)\|strong="(?P<identifier>[HG]\d+)"\\w\*')
    def replace_canonical(match):
        found.append({"identifier": match.group("identifier"),
                      "source_token": match.group(0),
                      "attached_word": match.group("word").strip()})
        return match.group("word")
    s = canonical.sub(replace_canonical, s)
    # Also recognize flattened WEBU forms. Some source tokens have no
    # closing \w* or * marker, e.g. word|strong="H6213" followed by a space.
    # The identifier belongs to the immediately preceding visible token.
    flattened = re.compile(
        r'(?P<word>[^\s|]+)\|strong="(?P<identifier>[HG]\d+)"(?:\\w\*|\*)?'
    )
    def replace_flat(match):
        found.append({"identifier": match.group("identifier"),
                      "source_token": match.group(0),
                      "attached_word": match.group("word")})
        return match.group("word")
    s = flattened.sub(replace_flat, s)
    return s, found

def clean_usfm(s: str) -> str:
    s, _ = extract_strongs(s)
    s = re.sub(r'\\f\s.*?\\f\*', ' ', s, flags=re.S)
    s = re.sub(r'\\x\s.*?\\x\*', ' ', s, flags=re.S)
    s = re.sub(r'\\w\s*(.*?)\|[^\\]*?\\w\*', r'\1', s)
    s = re.sub(r'\\\+?wh\s.*?\\\+?wh\*', ' ', s)
    s = re.sub(r'\\[\w+*]+\s*', ' ', s)
    s = s.replace('\\*',' ')
    s = re.sub(r'\s+', ' ', s)
    return s.strip()

def parse_book(filename: str, raw: str):
    code_match = re.search(r'-([A-Z0-9]{3})engwebu\.usfm$', filename)
    code = code_match.group(1) if code_match else None
    header = re.search(r'^\\h\s+(.+?)\s*$', raw, re.M)
    title = header.group(1).strip() if header else code
    chapters, verses, markers, annotations, issues = [], [], [], [], []
    chapter = None
    current_verse = None
    verse_buffer = []
    def flush():
        nonlocal verse_buffer, current_verse
        if current_verse is None: return
        label = current_verse
        raw_block = ' '.join(verse_buffer)
        # Preserve footnote text separately before removing USFM note markup.
        footnotes = re.findall(r'\\f\s+\+?\s*(.*?)\\f\*', raw_block)
        note_text = ' '.join(re.sub(r'\\[A-Za-z0-9+*]+\s*', ' ', n).strip() for n in footnotes).strip()
        annotation_cleaned, found_annotations = extract_strongs(raw_block)
        text = clean_usfm(annotation_cleaned)
        for ordinal, annotation in enumerate(found_annotations, 1):
            annotations.append({"chapter_number": chapter, "source_verse_label": label,
                                "annotation_order": ordinal, **annotation})
        if not text:
            # WEBU uses empty markers with notes to identify intentionally omitted verses.
            if note_text:
                kind = 'omitted_by_source_note' if re.search(r'omitted|not present|not in the best', note_text, re.I) else 'source_variant_note'
                markers.append({"chapter_number":chapter,"source_verse_label":label,"marker_type":kind,"source_note":note_text})
            else:
                issues.append(f"Empty verse text without an omission explanation at chapter {chapter}, verse {label}")
        else:
            m = re.fullmatch(r'(\d+)(?:-(\d+))?', label)
            if not m:
                issues.append(f"Unsupported verse label {label!r} in chapter {chapter}")
            else:
                first=int(m.group(1)); last=int(m.group(2) or first)
                if last < first:
                    issues.append(f"Descending verse range {label!r} in chapter {chapter}")
                else:
                    verses.append({"chapter_number":chapter,"verse_number":first,"verse_end_number":last,"source_verse_label":label,"verse_text":text})
        verse_buffer=[]
    for line in raw.splitlines():
        cm=re.match(r'^\\c\s+(\d+)',line)
        if cm:
            flush(); chapter=int(cm.group(1)); chapters.append(chapter); current_verse=None
            continue
        vm=re.match(r'^\\v\s+(\S+)(?:\s+(.*))?$',line)
        if vm:
            flush(); current_verse=vm.group(1); verse_buffer=[vm.group(2) or ""]
        elif current_verse is not None:
            if line.strip() and not re.match(r'^\\(?:id|ide|h|toc\d|mt\d?|ms\d?|s\d?|r|rem|cl|cp|qa|q\d?|p|m|b|li\d?|pi\d?|d|sp|ip|imt\d?|is\d?)\b',line.strip()):
                verse_buffer.append(line.strip())
            elif line.strip().startswith('\\'):
                rest=re.sub(r'^(?:\\[A-Za-z0-9+*]+\s*)+','',line.strip())
                if rest: verse_buffer.append(rest)
    flush()
    if not code: issues.append("Could not determine 3-character book code from filename")
    elif code not in BOOK_ORDER: issues.append(f"Unrecognized book code {code}")
    if len(chapters)!=len(set(chapters)): issues.append("Duplicate chapter markers")
    if chapters and chapters!=list(range(1,max(chapters)+1)): issues.append("Chapter sequence is not continuous from 1")
    seen=set()
    for v in verses:
        k=(v['chapter_number'],v['verse_number'])
        if k in seen: issues.append(f"Duplicate verse start marker {k}")
        seen.add(k)
    return {"code":code,"name":title,"testament":TESTAMENT.get(code,"other"),"chapters":sorted(set(chapters)),"verses":verses,"markers":markers,"annotations":annotations,"issues":issues}

def rest_request(url, key, method="GET", payload=None, prefer=None):
    data = None if payload is None else json.dumps(payload, ensure_ascii=False).encode()
    headers={"apikey":key,"Authorization":f"Bearer {key}","Content-Type":"application/json"}
    if prefer: headers["Prefer"]=prefer
    req=Request(url,data=data,headers=headers,method=method)
    with urlopen(req,timeout=60) as r: return r.read().decode()

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--zip', required=True, help='Path to original engwebu_usfm.zip')
    ap.add_argument('--out', default='webu-import-output')
    ap.add_argument('--import-to-supabase', action='store_true', help='Explicitly enable server-side import; still leaves all content unpublished')
    ap.add_argument('--batch-size', type=int, default=500)
    args=ap.parse_args()
    src=Path(args.zip); out=Path(args.out); out.mkdir(parents=True,exist_ok=True)
    if not src.exists(): ap.error(f"Archive not found: {src}")
    sha=hashlib.sha256(src.read_bytes()).hexdigest()
    parsed=[]; archive_names=[]
    with zipfile.ZipFile(src) as z:
        names=z.namelist(); archive_names=names
        files=[n for n in names if n.lower().endswith('.usfm') and not re.search(r'(FRT|GLO)',Path(n).name)]
        for name in files:
            parsed.append(parse_book(name,z.read(name).decode('utf-8-sig',errors='replace')))
    all_verses=[]; all_chapters=[]; all_markers=[]; all_annotations=[]; issues=[]
    for b in parsed:
        if b['code'] is None: issues.extend([f"{b['name']}: {x}" for x in b['issues']]); continue
        if b['code'] in [x['code'] for x in parsed[:parsed.index(b)]]: issues.append(f"Duplicate book code {b['code']}")
        if not b['chapters']: issues.append(f"{b['code']}: no chapter markers")
        issues.extend([f"{b['code']}: {x}" for x in b['issues']])
        for ch in b['chapters']: all_chapters.append({"book_code":b['code'],"chapter_number":ch})
        for v in b['verses']: all_verses.append({"book_code":b['code'],**v})
        for m in b['markers']: all_markers.append({"book_code":b['code'],**m})
        for a in b['annotations']: all_annotations.append({"book_code":b['code'],**a})
    # Defensive validation: never accept reader-facing verse text containing
    # Strong's field fragments that the extractor failed to recognize.
    strong_residue = sum(1 for v in all_verses if re.search(r'\|strong=', v['verse_text']))
    if strong_residue:
        issues.append(f"Unclean reader-facing verse text: {strong_residue} verse records still contain Strong's markup")
    expected=set(BOOK_ORDER); actual={b['code'] for b in parsed if b['code']}
    for c in sorted(expected-actual): issues.append(f"Missing expected source book {c}")
    for c in sorted(actual-expected): issues.append(f"Unexpected source book {c}")
    # Check source manifest if present; hash validation is separate from signature verification.
    manifest=[n for n in archive_names if 'sha' in n.lower() or 'md5' in n.lower()]
    report={"source_archive":src.name,"source_sha256":sha,"edition":"World English Bible Updated (WEBU)","source_url":"https://ebible.org/engwebu/","book_files":len(parsed),"unique_book_codes":len(actual),"chapter_markers":len(all_chapters),"verse_records_parsed":len(all_verses),"source_markers_preserved":len(all_markers),"strong_annotations_extracted":len(all_annotations),"issues_count":len(issues),"validation_passed":len(issues)==0,"published":False,"signature_verified":False,"notes":["Dry-run does not write to Supabase.","Archive SHA-256 is recorded; PGP signature has not been independently verified.","Verse bridges are stored as a single source unit with verse_number=start and verse_end_number=end; wording is not split.","Explicitly omitted verse markers with source omission notes are preserved separately and are not fabricated as verse text.","No imported Scripture is published by this tool.",
"Strong's annotations are extracted to a separate sidecar JSON and removed from reader-facing verse_text.",
"Supabase import is blocked while Strong's annotations exist until a dedicated schema mapping is installed."]}
    (out/'webu-validation-report.json').write_text(json.dumps({"summary":report,"issues":issues},ensure_ascii=False,indent=2),encoding='utf-8')
    with (out/'webu-books.csv').open('w',newline='',encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=['stable_code','name_en','testament','display_order']); w.writeheader()
        for i,b in enumerate(parsed,1): w.writerow({'stable_code':b['code'],'name_en':b['name'],'testament':b['testament'],'display_order':i})
    (out/'webu-staging-verses.json').write_text(json.dumps(all_verses,ensure_ascii=False),encoding='utf-8')
    (out/'webu-staging-chapters.json').write_text(json.dumps(all_chapters,ensure_ascii=False),encoding='utf-8')
    (out/'webu-staging-markers.json').write_text(json.dumps(all_markers,ensure_ascii=False,indent=2),encoding='utf-8')
    (out/'webu-staging-strongs.json').write_text(json.dumps(all_annotations,ensure_ascii=False,indent=2),encoding='utf-8')
    if args.import_to_supabase and all_annotations:
        raise SystemExit("Import blocked: Strong's annotations are staged separately; install a dedicated database schema mapping before importing.")
    if args.import_to_supabase:
        if issues: raise SystemExit("Import blocked: validation has issues. Review webu-validation-report.json")
        url=os.getenv('SUPABASE_URL','').rstrip('/'); key=os.getenv('SUPABASE_SERVICE_ROLE_KEY','')
        if not url or not key: raise SystemExit("Import blocked: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the server-side environment only.")
        # Import requires a previously created bible_versions row. Resolve it by code; never create/publish automatically.
        version_code='WEBU'
        rows=json.loads(rest_request(f"{url}/rest/v1/bible_versions?code=eq.{version_code}&select=id,is_published",key))
        if len(rows)!=1: raise SystemExit("Import blocked: create exactly one bible_versions row with code WEBU first.")
        if rows[0].get('is_published'): raise SystemExit("Import blocked: WEBU version is already published; importer will not overwrite published Scripture.")
        version_id=rows[0]['id']
        # Existing book/chapter rows are resolved by stable code; inserts are idempotent via conflict keys.
        for b in parsed:
            rest_request(f"{url}/rest/v1/bible_books?on_conflict=stable_code",key,"POST",[{"stable_code":b['code'],"name_en":b['name'],"abbreviation":b['code'],"testament":b['testament'],"display_order":BOOK_ORDER.index(b['code'])+1}],"resolution=merge-duplicates,return=minimal")
        book_rows=json.loads(rest_request(f"{url}/rest/v1/bible_books?select=id,stable_code",key))
        book_ids={x['stable_code']:x['id'] for x in book_rows}
        for start in range(0,len(all_chapters),args.batch_size):
            batch=all_chapters[start:start+args.batch_size]
            payload=[{"book_id":book_ids[x['book_code']],"chapter_number":x['chapter_number']} for x in batch]
            rest_request(f"{url}/rest/v1/bible_chapters?on_conflict=book_id,chapter_number",key,"POST",payload,"resolution=merge-duplicates,return=minimal")
        chapter_rows=json.loads(rest_request(f"{url}/rest/v1/bible_chapters?select=id,book_id,chapter_number",key))
        chapter_ids={(x['book_id'],x['chapter_number']):x['id'] for x in chapter_rows}
        for start in range(0,len(all_verses),args.batch_size):
            batch=all_verses[start:start+args.batch_size]
            payload=[{"version_id":version_id,"chapter_id":chapter_ids[(book_ids[x['book_code']],x['chapter_number'])],"verse_number":x['verse_number'],"verse_end_number":x['verse_end_number'],"verse_text":x['verse_text'],"source_verse_label":x['source_verse_label'],"is_published":False} for x in batch]
            rest_request(f"{url}/rest/v1/bible_verses?on_conflict=version_id,chapter_id,verse_number",key,"POST",payload,"resolution=merge-duplicates,return=minimal")
        for start in range(0,len(all_markers),args.batch_size):
            batch=all_markers[start:start+args.batch_size]
            payload=[{"version_id":version_id,"chapter_id":chapter_ids[(book_ids[x['book_code']],x['chapter_number'])],"source_verse_label":x['source_verse_label'],"marker_type":x['marker_type'],"source_note":x['source_note'],"is_published":False} for x in batch]
            rest_request(f"{url}/rest/v1/bible_verse_source_markers?on_conflict=version_id,chapter_id,source_verse_label",key,"POST",payload,"resolution=merge-duplicates,return=minimal")
        report['supabase_import_completed']=True
        (out/'webu-import-result.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False,indent=2))
    if issues: print("\nVALIDATION ISSUES (first 30):\n"+"\n".join(issues[:30]),file=sys.stderr)
    sys.exit(0 if not issues else 2)

if __name__=='__main__': main()
