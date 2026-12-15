#!/usr/bin/env python3
"""Import reviewed Natural Hinglish JSONL into the separate Supabase transliteration table."""
import argparse, json, os, sys, time
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError

def api(base, key, path, method="GET", payload=None, prefer=None):
    headers={"apikey":key, "Authorization":f"Bearer {key}", "Content-Type":"application/json"}
    if prefer: headers["Prefer"]=prefer
    data=None if payload is None else json.dumps(payload,ensure_ascii=False).encode("utf-8")
    req=Request(base.rstrip("/")+"/rest/v1/"+path, data=data, headers=headers, method=method)
    try:
        with urlopen(req,timeout=90) as r:
            body=r.read().decode("utf-8")
            return json.loads(body) if body else None
    except HTTPError as e:
        raise RuntimeError(f"Supabase API error {e.code}: {e.read().decode('utf-8','replace')[:1200]}")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input",required=True)
    p.add_argument("--batch-size",type=int,default=300)
    p.add_argument("--dry-run",action="store_true")
    args=p.parse_args()
    base=os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL")
    key=os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_SECRET_KEY")
    if not base or not key:
        sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in your local environment.")
    rows=[json.loads(x) for x in open(args.input,encoding="utf-8") if x.strip()]
    if len(rows)!=31104:
        sys.exit(f"Expected 31,104 verse rows; found {len(rows)}. Stopping without import.")
    if any(r.get("version_code")!="IRVHIN" or r.get("script")!="hinglish-natural" for r in rows):
        sys.exit("Input contains unexpected version/script values.")
    version=api(base,key,"bible_versions?code=eq.IRVHIN&select=id")
    if len(version)!=1: sys.exit("Could not resolve exactly one IRVHIN edition.")
    version_id=version[0]["id"]
    books=api(base,key,"bible_books?select=id,stable_code")
    book_ids={b["stable_code"]:b["id"] for b in books}
    chapters=api(base,key,"bible_chapters?select=id,book_id,chapter_number")
    chapter_ids={(c["book_id"],int(c["chapter_number"])):c["id"] for c in chapters}
    payload=[]
    missing=[]
    for r in rows:
        bid=book_ids.get(r["book_code"])
        cid=chapter_ids.get((bid,int(r["chapter_number"]))) if bid else None
        if not cid:
            missing.append((r["book_code"],r["chapter_number"]))
            continue
        payload.append({
            "version_id":version_id,"chapter_id":cid,
            "verse_number":int(r["verse_number"]),
            "script_code":"hinglish-natural",
            "verse_text":r["verse_text_hinglish"],
            "source_text_sha256":r["source_text_sha256"]
        })
    if missing:
        sys.exit(f"Missing book/chapter mappings: {missing[:10]}. No rows uploaded.")
    keys_seen={(x["chapter_id"],x["verse_number"]) for x in payload}
    if len(keys_seen)!=31104:
        sys.exit(f"Expected 31,104 unique chapter/verse positions; found {len(keys_seen)}.")
    print(f"Validated {len(payload):,} verse-aligned rows for IRVHIN.")
    if args.dry_run:
        print("Dry run only. No Supabase writes performed.")
        return
    for start in range(0,len(payload),args.batch_size):
        batch=payload[start:start+args.batch_size]
        api(base,key,"bible_verse_transliterations?on_conflict=version_id,chapter_id,verse_number,script_code",
            method="POST",payload=batch,prefer="resolution=merge-duplicates,return=minimal")
        print(f"Uploaded {min(start+len(batch),len(payload)):,}/{len(payload):,}")
    print("Import complete. The Hindi Bible edition and original Hindi verses were not modified.")
if __name__=="__main__": main()
