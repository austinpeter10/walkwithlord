#!/usr/bin/env python3
"""Walk with LORD — IRV Hindi importer. Dry-run by default; never publishes content."""
from __future__ import annotations
import argparse, hashlib, json, os, re, sys, time, zipfile
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

EXPECTED_SHA256 = "94793c35e1b42e3f7a02c03ab7863234a9cf3e19b6610f61d1fa9104266a25e3"
EXPECTED_BOOKS, EXPECTED_CHAPTERS, EXPECTED_VERSES = 66, 1189, 31104
VERSION_CODE, BASE_URL = "IRVHIN", "https://fxhysypxhjzaocmgqlgy.supabase.co"
PAGE_SIZE, RETRYABLE = 1000, {429, 500, 502, 503, 504}
VERSE_LABEL = re.compile(r"^(\d+)(?:-(\d+))?$")
NOTE_BLOCKS = [re.compile(r"\\f\s.*?\\f\*", re.S), re.compile(r"\\x\s.*?\\x\*", re.S)]


def clean_verse(raw: str) -> str:
    s = raw
    for pattern in NOTE_BLOCKS: s = pattern.sub(" ", s)
    s = re.sub(r"\\bdit\b.*?\\bdit\*", " ", s, flags=re.S)
    # Retain text inside character styles (e.g. \it ... \it*) and remove markers.
    s = re.sub(r"\\\+?[A-Za-z][A-Za-z0-9-]*\*?", " ", s)
    s = s.replace("~", " ")
    return re.sub(r"\s+", " ", s).strip()


def plain_note(raw: str) -> str:
    # Keep the note wording while removing USFM formatting/reference fields.
    value = re.sub(r"\\[A-Za-z+][A-Za-z0-9+*-]*\s*", " ", raw)
    value = re.sub(r"\\[A-Za-z+][A-Za-z0-9+*-]*\*?", " ", value)
    value = value.replace("~", " ")
    return re.sub(r"\s+", " ", value).strip()


def extract_notes(raw: str, book_code: str, chapter: int, verse_label: str):
    notes = []
    for match in re.finditer(r"\\f\s*(.*?)\\f\*", raw, re.S):
        body = match.group(1)
        notes.append({"book_code": book_code, "chapter_number": chapter,
                      "source_verse_label": verse_label, "note_type": "footnote",
                      "note_text": plain_note(body), "source_usfm": match.group(0)})
    for match in re.finditer(r"\\x\s*(.*?)\\x\*", raw, re.S):
        body = match.group(1)
        notes.append({"book_code": book_code, "chapter_number": chapter,
                      "source_verse_label": verse_label, "note_type": "cross_reference",
                      "note_text": plain_note(body), "source_usfm": match.group(0)})
    for match in re.finditer(r"\\bdit\s*(.*?)\\bdit\*", raw, re.S):
        body = match.group(1)
        notes.append({"book_code": book_code, "chapter_number": chapter,
                      "source_verse_label": verse_label, "note_type": "inline_reference",
                      "note_text": plain_note(body), "source_usfm": match.group(0)})
    return notes


def parse_book(filename: str, source: str) -> dict:
    cm = re.search(r"^\\id\s+([A-Z0-9]{3})\b", source, re.M)
    code = cm.group(1) if cm else None
    toc2 = re.search(r"^\\toc2\s+(.+?)\s*$", source, re.M)
    toc3 = re.search(r"^\\toc3\s+(.+?)\s*$", source, re.M)
    name = toc2.group(1).strip() if toc2 else (toc3.group(1).strip() if toc3 else code or filename)
    chapters, verses, notes, issues = [], [], [], []
    chapter = None; label = None; buffer = []; seen = set()
    def flush():
        nonlocal buffer, label
        if label is None: return
        m = VERSE_LABEL.fullmatch(label)
        if not m:
            issues.append(f"Unsupported verse label {label!r} in chapter {chapter}")
        else:
            start, end = int(m.group(1)), int(m.group(2) or m.group(1))
            raw_text = " ".join(buffer)
            notes.extend(extract_notes(raw_text, code, chapter, label))
            text = clean_verse(raw_text)
            key = (chapter, start)
            if key in seen: issues.append(f"Duplicate verse start {chapter}:{start}")
            seen.add(key)
            if end < start: issues.append(f"Descending verse range {label!r}")
            elif not text: issues.append(f"Empty Scripture text at {chapter}:{label}")
            else: verses.append({"chapter_number":chapter,"verse_number":start,"verse_end_number":end,"source_verse_label":label,"verse_text":text})
        buffer=[]; label=None
    for line in source.splitlines():
        stripped=line.strip()
        c=re.match(r"^\\c\s+(\d+)\s*$",stripped)
        if c:
            flush(); chapter=int(c.group(1)); chapters.append(chapter); continue
        v=re.match(r"^\\v\s+(\S+)(?:\s+(.*))?$",line)
        if v:
            flush()
            if chapter is None: issues.append("Verse marker appears before chapter"); continue
            label=v.group(1); buffer=[v.group(2) or ""]; continue
        if label is not None and stripped:
            # Continuation lines belong to current verse. Structural section headings
            # are excluded; paragraph and poetry markers are harmlessly cleaned later.
            if re.match(r"^\\(?:s\d*|r|d|sp|cl|cp|qa|ms\d*|mt\d*|mr|sr|periph|ie)\b",stripped):
                continue
            buffer.append(stripped)
    flush()
    if not code: issues.append("Missing/invalid USFM \\id")
    if not chapters: issues.append("No chapter markers")
    if len(chapters)!=len(set(chapters)): issues.append("Duplicate chapter markers")
    if chapters and chapters != list(range(1,max(chapters)+1)): issues.append("Chapter sequence is not continuous")
    return {"code":code,"name":name,"abbreviation":toc3.group(1).strip() if toc3 else "","chapters":chapters,"verses":verses,"notes":notes,"issues":issues}


def parse_archive(path: Path):
    digest=hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != EXPECTED_SHA256: raise RuntimeError(f"Archive SHA-256 mismatch: {digest}")
    with zipfile.ZipFile(path) as z:
        files=sorted(n for n in z.namelist() if n.lower().endswith('.usfm'))
        books=[parse_book(n,z.read(n).decode('utf-8-sig',errors='strict')) for n in files]
    codes=[b['code'] for b in books]
    if len(books)!=EXPECTED_BOOKS or len(set(codes))!=EXPECTED_BOOKS: raise RuntimeError(f"Expected 66 unique USFM books; found {len(books)} files and {len(set(codes))} IDs")
    issues=[f"{b['code']}: {x}" for b in books for x in b['issues']]
    chapters=[{"book_code":b['code'],"chapter_number":c} for b in books for c in b['chapters']]
    verses=[{"book_code":b['code'],**v} for b in books for v in b['verses']]
    notes=[n for b in books for n in b['notes']]
    if len(chapters)!=EXPECTED_CHAPTERS: issues.append(f"Expected {EXPECTED_CHAPTERS} chapters; got {len(chapters)}")
    if len(verses)!=EXPECTED_VERSES: issues.append(f"Expected {EXPECTED_VERSES} verses; got {len(verses)}")
    if issues: raise RuntimeError("Source validation failed:\n- "+"\n- ".join(issues[:50]))
    return digest,books,chapters,verses,notes


def request(url,key,method="GET",payload=None,prefer=None,headers_extra=None):
    data=None if payload is None else json.dumps(payload,ensure_ascii=False,separators=(",",":")).encode()
    h={"apikey":key,"Content-Type":"application/json","User-Agent":"WalkWithLord-IRVHIN-Importer/1.0"}
    if key.startswith("eyJ"): h["Authorization"]="Bearer "+key
    if prefer: h["Prefer"]=prefer
    if headers_extra: h.update(headers_extra)
    for attempt in range(5):
        try:
            req=Request(url,data=data,headers=h,method=method)
            with urlopen(req,timeout=120) as r: return r.read().decode(),dict(r.headers)
        except HTTPError as e:
            detail=e.read().decode(errors='replace')
            if e.code in RETRYABLE and attempt<4: time.sleep(min(2**attempt,15)); continue
            raise RuntimeError(f"Supabase HTTP {e.code}: {detail}") from e
        except URLError as e:
            if attempt<4: time.sleep(min(2**attempt,15)); continue
            raise RuntimeError(f"Supabase connection failed: {e}") from e


def get_rows(base,key,table,select,filters="",order=None):
    rows=[]; offset=0
    while True:
        q=f"select={quote(select,safe=',:*()')}"+("&"+filters if filters else "")
        if order: q += "&order=" + quote(order, safe=",.")
        body,_=request(f"{base}/rest/v1/{table}?{q}",key,headers_extra={"Range-Unit":"items","Range":f"{offset}-{offset+PAGE_SIZE-1}"})
        batch=json.loads(body or '[]')
        if not isinstance(batch,list): raise RuntimeError(f"Unexpected {table} response")
        rows.extend(batch)
        if len(batch)<PAGE_SIZE: return rows
        offset+=len(batch)


def post_batches(base,key,table,rows,conflict,batch_size):
    for i in range(0,len(rows),batch_size):
        batch=rows[i:i+batch_size]
        q=f"on_conflict={quote(conflict,safe=',')}"
        request(f"{base}/rest/v1/{table}?{q}",key,"POST",batch,"resolution=ignore-duplicates,return=minimal")
        print(f"Inserted/checked {table}: {min(i+len(batch),len(rows)):,}/{len(rows):,}",flush=True)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--zip',required=True,help='Original hin2017_usfm.zip')
    ap.add_argument('--out',default='hindi-import-output')
    ap.add_argument('--import-to-supabase',action='store_true',help='Explicitly write unpublished IRVHIN verses after preflight')
    ap.add_argument('--batch-size',type=int,default=300)
    args=ap.parse_args()
    if not 1<=args.batch_size<=500: ap.error('--batch-size must be between 1 and 500')
    src=Path(args.zip); out=Path(args.out); out.mkdir(parents=True,exist_ok=True)
    if not src.is_file(): ap.error(f"Archive not found: {src}")
    digest,books,chapters,verses,notes=parse_archive(src)
    report={"edition_code":VERSION_CODE,"source_sha256":digest,"books":len(books),"chapters":len(chapters),"verses":len(verses),"verse_ranges":sum(v['verse_end_number']>v['verse_number'] for v in verses),"source_notes":len(notes),"validation_passed":True,"database_written":False,"published":False}
    (out/'hindi-validation-report.json').write_text(json.dumps({"summary":report,"issues":[]},ensure_ascii=False,indent=2),encoding='utf-8')
    (out/'hindi-staging-verses.json').write_text(json.dumps(verses,ensure_ascii=False,indent=2),encoding='utf-8')
    (out/'hindi-staging-chapters.json').write_text(json.dumps(chapters,ensure_ascii=False,indent=2),encoding='utf-8')
    (out/'hindi-source-notes.json').write_text(json.dumps(notes,ensure_ascii=False,indent=2),encoding='utf-8')
    print("SOURCE VALIDATION PASSED:",json.dumps(report,ensure_ascii=False))
    if not args.import_to_supabase:
        print("DRY RUN ONLY. No network request or database write was performed.")
        return 0
    base=os.getenv('SUPABASE_URL',BASE_URL).rstrip('/'); key=os.getenv('SUPABASE_SECRET_KEY') or os.getenv('SUPABASE_SERVICE_ROLE_KEY') or ''
    if not key: raise RuntimeError("Set SUPABASE_SECRET_KEY (preferred) or SUPABASE_SERVICE_ROLE_KEY in this local terminal only.")
    if base!=BASE_URL: raise RuntimeError(f"Project URL mismatch. Expected {BASE_URL}; got {base}")
    versions=get_rows(base,key,'bible_versions','id,code,is_published',f"code=eq.{VERSION_CODE}",order='code')
    if len(versions)!=1 or versions[0]['is_published'] is not False: raise RuntimeError("STOP: IRVHIN must exist exactly once and remain unpublished.")
    webu=get_rows(base,key,'bible_versions','id,code,is_published',"code=eq.WEBU",order='code')
    if len(webu)!=1 or webu[0]['is_published'] is not True: raise RuntimeError("STOP: WEBU must exist exactly once and remain published.")
    version_id=versions[0]['id']
    webu_id=webu[0]['id']
    webu_verses_before=get_rows(base,key,'bible_verses','chapter_id,verse_number,verse_end_number,source_verse_label,verse_text,is_published',f"version_id=eq.{webu_id}",order='chapter_id,verse_number')
    if len(webu_verses_before)!=38029 or any(r.get('is_published') is not True for r in webu_verses_before):
        raise RuntimeError(f"STOP: WEBU baseline is unexpected ({len(webu_verses_before)} rows or unpublished rows detected).")
    webu_fingerprint_before=hashlib.sha256(json.dumps(webu_verses_before,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')).hexdigest()
    book_rows=get_rows(base,key,'bible_books','id,stable_code',order='stable_code')
    book_ids={r['stable_code']:r['id'] for r in book_rows}
    expected_codes={b['code'] for b in books}
    if not expected_codes.issubset(book_ids): raise RuntimeError("STOP: one or more source book codes are missing from bible_books; no catalogue rows will be created.")
    chapter_rows=get_rows(base,key,'bible_chapters','id,book_id,chapter_number',order='book_id,chapter_number')
    chapter_ids={(r['book_id'],int(r['chapter_number'])):r['id'] for r in chapter_rows}
    chapter_map={ (c['book_code'],c['chapter_number']):chapter_ids.get((book_ids[c['book_code']],c['chapter_number'])) for c in chapters }
    missing=[k for k,v in chapter_map.items() if not v]
    if missing: raise RuntimeError(f"STOP: {len(missing)} source chapters are missing from bible_chapters; no catalogue rows will be created.")
    existing=get_rows(base,key,'bible_verses','chapter_id,verse_number,verse_end_number,source_verse_label,verse_text,is_published',f"version_id=eq.{version_id}",order='chapter_id,verse_number')
    by_key={(r['chapter_id'],int(r['verse_number'])):r for r in existing}
    payload=[]; identical=0; conflicts=[]
    for v in verses:
        ch_id=chapter_map[(v['book_code'],v['chapter_number'])]
        key_tuple=(ch_id,v['verse_number'])
        prior=by_key.get(key_tuple)
        if prior:
            same=(int(prior['verse_end_number'])==v['verse_end_number'] and prior.get('source_verse_label')==v['source_verse_label'] and prior.get('verse_text')==v['verse_text'] and prior.get('is_published') is False)
            if same: identical+=1
            else: conflicts.append(f"{v['book_code']} {v['chapter_number']}:{v['source_verse_label']}")
        else:
            payload.append({"version_id":version_id,"chapter_id":ch_id,"verse_number":v['verse_number'],"verse_end_number":v['verse_end_number'],"source_verse_label":v['source_verse_label'],"verse_text":v['verse_text'],"is_published":False})
    if conflicts: raise RuntimeError("STOP: existing IRVHIN rows conflict with source (first 20): "+", ".join(conflicts[:20]))
    if len(existing)>EXPECTED_VERSES: raise RuntimeError("STOP: IRVHIN already contains more rows than expected.")
    # All validation and conflict checks complete before the first write.
    print(f"PREFLIGHT PASSED: {len(payload)} new verses; {identical} identical existing verses; 0 conflicts.")
    post_batches(base,key,'bible_verses',payload,'version_id,chapter_id,verse_number',args.batch_size)
    # Verify exact post-import state and confirm the WEBU edition metadata is unchanged.
    after=get_rows(base,key,'bible_verses','chapter_id,verse_number,verse_end_number,source_verse_label,verse_text,is_published',f"version_id=eq.{version_id}",order='chapter_id,verse_number')
    if len(after)!=EXPECTED_VERSES or any(r.get('is_published') is not False for r in after):
        raise RuntimeError(f"POST-CHECK FAILED: IRVHIN has {len(after)} rows or a published row.")
    after_map={(r['chapter_id'],int(r['verse_number'])):r for r in after}
    mismatches=[]
    for v in verses:
        ch_id=chapter_map[(v['book_code'],v['chapter_number'])]
        actual=after_map.get((ch_id,v['verse_number']))
        if not actual or int(actual['verse_end_number'])!=v['verse_end_number'] or actual.get('source_verse_label')!=v['source_verse_label'] or actual.get('verse_text')!=v['verse_text'] or actual.get('is_published') is not False:
            mismatches.append(f"{v['book_code']} {v['chapter_number']}:{v['source_verse_label']}")
            if len(mismatches)>=20: break
    if mismatches:
        raise RuntimeError("POST-CHECK FAILED: source/database text mismatch: "+", ".join(mismatches))
    webu_after=get_rows(base,key,'bible_versions','id,code,is_published','code=eq.WEBU',order='code')
    if webu_after!=webu: raise RuntimeError("POST-CHECK FAILED: WEBU metadata changed unexpectedly.")
    webu_verses_after=get_rows(base,key,'bible_verses','chapter_id,verse_number,verse_end_number,source_verse_label,verse_text,is_published',f"version_id=eq.{webu_id}",order='chapter_id,verse_number')
    webu_fingerprint_after=hashlib.sha256(json.dumps(webu_verses_after,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')).hexdigest()
    if len(webu_verses_after)!=len(webu_verses_before) or webu_fingerprint_after!=webu_fingerprint_before:
        raise RuntimeError("POST-CHECK FAILED: WEBU verse records changed unexpectedly.")
    report.update({"database_written":bool(payload),"published":False,"supabase_import_verified":True,"new_verses_inserted":len(payload),"identical_existing_verses":identical,"final_verse_count":len(after),"all_verse_texts_match_source":True,"source_notes_exported_locally":len(notes),"webu_metadata_unchanged":True,"webu_verse_count_before":len(webu_verses_before),"webu_verse_count_after":len(webu_verses_after),"webu_verse_fingerprint_unchanged":True})
    (out/'hindi-import-result.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print("IMPORT VERIFIED:",json.dumps(report,ensure_ascii=False))
    return 0

if __name__=='__main__':
    try: raise SystemExit(main())
    except Exception as exc:
        print(f"STOP: {exc}",file=sys.stderr); raise SystemExit(2)
