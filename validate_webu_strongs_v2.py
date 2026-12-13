#!/usr/bin/env python3
"""Read-only WEBU USFM Strong's sidecar validator, mirroring importer continuation handling."""
from __future__ import annotations
import argparse, json, re, sys, zipfile
from collections import Counter
from pathlib import Path

BOOK_RE = re.compile(r'-([A-Z0-9]{3})engwebu\.usfm$', re.I)
VERSE_RE = re.compile(r'^\\v\s+(\S+)(?:\s+(.*))?$')
CHAPTER_RE = re.compile(r'^\\c\s+(\d+)')
CANONICAL_RE = re.compile(r'\\w\s*(?P<word>[^\\|]+?)\|strong="(?P<identifier>[HG]\d+)"\\w\*')
FLATTENED_RE = re.compile(r'(?P<word>[^\s|]+)\|strong="(?P<identifier>[HG]\d+)"(?:\\w\*|\*)?')
# Keep this in sync with parse_book() in import_webu.py.
SKIP_LINE = re.compile(r'^\\(?:id|ide|h|toc\d|mt\d?|ms\d?|s\d?|r|rem|cl|cp|qa|q\d?|p|m|b|li\d?|pi\d?|d|sp|ip|imt\d?|is\d?)\b')
LEADING_MARKERS = re.compile(r'^(?:\\[A-Za-z0-9+*]+\s*)+')

def source_annotations(zip_path: Path):
    records=[]
    with zipfile.ZipFile(zip_path) as z:
        files=[n for n in z.namelist() if n.lower().endswith('.usfm') and not re.search(r'(FRT|GLO)',Path(n).name,re.I)]
        for name in files:
            match=BOOK_RE.search(Path(name).name)
            if not match: continue
            book=match.group(1).upper()
            lines=z.read(name).decode('utf-8-sig',errors='replace').splitlines()
            chapter=None; label=None; buf=[]
            def flush():
                if label is None: return
                raw=' '.join(buf)
                found=[]
                # Match import_webu.py exactly: canonical USFM fields first, then flattened fields.
                def canonical_repl(hit):
                    found.append((hit.group('identifier'), hit.group('word').strip()))
                    return hit.group('word')
                cleaned=CANONICAL_RE.sub(canonical_repl, raw)
                def flattened_repl(hit):
                    found.append((hit.group('identifier'), hit.group('word')))
                    return hit.group('word')
                FLATTENED_RE.sub(flattened_repl, cleaned)
                for ordinal, (identifier, word) in enumerate(found,1):
                    records.append({'book_code':book,'chapter_number':chapter,'source_verse_label':label,
                                    'annotation_order':ordinal,'identifier':identifier,'attached_word':word})
            for line in lines:
                cm=CHAPTER_RE.match(line)
                if cm:
                    flush(); chapter=int(cm.group(1)); label=None; buf=[]; continue
                vm=VERSE_RE.match(line)
                if vm:
                    flush(); label=vm.group(1); buf=[vm.group(2) or '']; continue
                if label is not None and line.strip():
                    stripped=line.strip()
                    if not SKIP_LINE.match(stripped):
                        buf.append(stripped)
                    elif stripped.startswith('\\'):
                        rest=LEADING_MARKERS.sub('',stripped)
                        if rest: buf.append(rest)
            flush()
    return records

def key(x):
    return (str(x.get('book_code')), int(x.get('chapter_number')), str(x.get('source_verse_label')),
            int(x.get('annotation_order')), str(x.get('identifier')), str(x.get('attached_word')))

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--zip',required=True); ap.add_argument('--sidecar',required=True)
    ap.add_argument('--out',default='webu-strongs-validation-report-v2.json')
    args=ap.parse_args()
    with open(args.sidecar,encoding='utf-8') as f: actual=json.load(f)
    expected=source_annotations(Path(args.zip))
    ec=Counter(key(x) for x in expected); ac=Counter(key(x) for x in actual)
    missing=[(k,n-ac[k]) for k,n in ec.items() if n>ac[k]]
    extra=[(k,n-ec[k]) for k,n in ac.items() if n>ec[k]]
    positions=Counter((str(x.get('book_code')),int(x.get('chapter_number')),str(x.get('source_verse_label')),int(x.get('annotation_order'))) for x in actual)
    dup=[(p,n) for p,n in positions.items() if n>1]
    missing_n=sum(n for _,n in missing); extra_n=sum(n for _,n in extra)
    report={
      'source_annotations_with_importer_continuation_rules':len(expected),
      'sidecar_annotations':len(actual),
      'exact_record_matches':sum(min(n,ac[k]) for k,n in ec.items()),
      'missing_records_count':missing_n,'extra_records_count':extra_n,
      'duplicate_sidecar_positions_count':len(dup),
      'comparison_passed':len(expected)==len(actual) and missing_n==0 and extra_n==0 and not dup,
      'notes':['Read-only comparison; no source or staging files are modified.',
       'Includes paragraph/continuation lines using the same continuation handling as import_webu.py.',
       'Applies both canonical and flattened Strong’s extraction patterns in the same order as import_webu.py.',
       'Compares book, chapter, source verse label, annotation order, identifier, and attached word.',
       'This validates extraction fidelity, not the linguistic correctness of the source Strong’s tagging.'],
      'missing_samples':[[*k,n] for k,n in missing[:20]],
      'extra_samples':[[*k,n] for k,n in extra[:20]],
      'duplicate_position_samples':[[*p,n] for p,n in dup[:20]]}
    Path(args.out).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False,indent=2))
    sys.exit(0 if report['comparison_passed'] else 1)
if __name__=='__main__': main()
