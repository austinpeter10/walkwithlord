#!/usr/bin/env python3
"""
Generate a verse-aligned Natural Hinglish draft from IRV Hindi staging JSON.
No network calls or third-party packages required.

This is a phonetic transliteration draft, not a new Bible translation.
Review proper names, compounds, and theological terms before public release.
"""
import argparse, json, re, sys
from pathlib import Path

CONSONANTS = {
    "क":"k","ख":"kh","ग":"g","घ":"gh","ङ":"ng",
    "च":"ch","छ":"chh","ज":"j","झ":"jh","ञ":"ny",
    "ट":"t","ठ":"th","ड":"d","ढ":"dh","ण":"n",
    "त":"t","थ":"th","द":"d","ध":"dh","न":"n",
    "प":"p","फ":"ph","ब":"b","भ":"bh","म":"m",
    "य":"y","र":"r","ल":"l","व":"v",
    "श":"sh","ष":"sh","स":"s","ह":"h",
    "क़":"q","ख़":"kh","ग़":"gh","ज़":"z","ड़":"r","ढ़":"rh","फ़":"f",
}
VOWELS = {"अ":"a","आ":"aa","इ":"i","ई":"i","उ":"u","ऊ":"u","ऋ":"ri","ए":"e","ऐ":"ai","ओ":"o","औ":"au"}
MATras = {"ा":"aa","ि":"i","ी":"i","ु":"u","ू":"u","ृ":"ri","े":"e","ै":"ai","ो":"o","ौ":"au"}
SIGNS = {"ं":"n","ँ":"n","ः":"h","़":"","ऽ":"'","्":""}
NUKTA = "़"
VIRAMA = "्"
INDEPENDENT = set(VOWELS)
DIACRITICS = set(MATras) | set(SIGNS) | {NUKTA}

def tokenize_word(word):
    """Return phonetic syllable tuples (onset, vowel, explicit_vowel)."""
    out=[]
    i=0
    while i < len(word):
        ch=word[i]
        if ch in VOWELS:
            out.append(("", VOWELS[ch], True)); i+=1; continue
        if ch in CONSONANTS:
            onset=CONSONANTS[ch]; i+=1
            if i < len(word) and word[i] == NUKTA:
                # Nuktas are already represented by precomposed letters in normal inputs.
                i+=1
            if i < len(word) and word[i] == VIRAMA:
                out.append((onset, "", True)); i+=1; continue
            if i < len(word) and word[i] in MATras:
                out.append((onset, MATras[word[i]], True)); i+=1; continue
            out.append((onset, "a", False)); continue
        if ch in MATras:
            # Orphan matra: preserve its vowel sound rather than dropping content.
            out.append(("", MATras[ch], True)); i+=1; continue
        if ch in SIGNS:
            if out:
                onset,vowel,explicit=out[-1]
                out[-1]=(onset, vowel + SIGNS[ch], explicit)
            else:
                out.append(("",SIGNS[ch],True))
            i+=1; continue
        # Preserve punctuation, digits, and any unexpected character.
        out.append((ch, "", True)); i+=1
    return out

def transliterate_word(word):
    syllables=tokenize_word(word)
    # Hindi schwa deletion approximation:
    # 1) drop inherent 'a' at word end;
    # 2) drop a medial inherent 'a' before a consonant cluster when the
    #    following syllable itself has an explicit vowel.
    rendered=[]
    for idx,(onset,vowel,explicit) in enumerate(syllables):
        if not explicit and vowel=="a":
            if idx == len(syllables)-1:
                vowel=""
            # Keep medial schwas by default for readable everyday Hinglish.
            # Only word-final inherent vowels are removed automatically.
        rendered.append(onset+vowel)
    text="".join(rendered)
    # Readability conventions used in everyday Hinglish.
    text=text.replace("aa","aa").replace("ee","ee").replace("oo","oo")
    return text

def transliterate_text(text):
    # Keep spaces, punctuation, digits, and verse text structure intact.
    parts=re.split(r"([\s।॥,;:!?\"'“”‘’()\[\]{}—–-]+)", text)
    out=[]
    for part in parts:
        if not part:
            continue
        if re.search(r"[\u0900-\u097F]", part):
            # Preserve any embedded non-Devanagari symbols by tokenizing around them.
            tokens=re.findall(r"[\u0900-\u097F]+|[^\u0900-\u097F]+",part)
            out.append("".join(transliterate_word(t) if re.fullmatch(r"[\u0900-\u097F]+",t) else t for t in tokens))
        else:
            out.append(part)
    result="".join(out)
    # Common biblical vocabulary and names are normalized to familiar Hinglish spellings.
    glossary = {
        "parameshvar":"Parmeshwar", "parmeshvar":"Parmeshwar", "prmeshvar":"Parmeshwar",
        "men":"mein", "kaa":"ka", "kee":"ki", "thaa":"tha",
        "eeshu":"Yeshu", "yeshu":"Yeshu", "masih":"Masih",
        "prabhu":"Prabhu", "aatma":"Aatma", "pavitra":"Pavitra",
        "israel":"Israel", "yarooshalem":"Yarushalem",
        "yakoob":"Yaqub", "ibraheem":"Ibrahim", "moosa":"Musa",
        "daood":"Dawood", "yuhanna":"Yuhanna", "yashaya":"Yashaya",
    }
    # Replace whole romanized words only; do not alter substrings.
    for source, target in glossary.items():
        result=re.sub(r"(?i)(?<![A-Za-z])"+re.escape(source)+r"(?![A-Za-z])", target, result)
    # Capitalize the first Latin letter of each verse for clean reader presentation.
    result=re.sub(r"(^|[।.!?]+\\s*)([a-z])", lambda m:m.group(1)+m.group(2).upper(), result)
    return result

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input", required=True, help="hindi-staging-verses.json")
    p.add_argument("--output", required=True, help="Output JSONL file")
    p.add_argument("--version-code", default="IRVHIN")
    args=p.parse_args()
    rows=json.loads(Path(args.input).read_text(encoding="utf-8"))
    count=0
    with Path(args.output).open("w",encoding="utf-8",newline="\n") as f:
        for row in rows:
            hindi=row["verse_text"]
            record={
                "version_code":args.version_code,
                "book_code":row["book_code"],
                "chapter_number":row["chapter_number"],
                "verse_number":row["verse_number"],
                "verse_end_number":row.get("verse_end_number",row["verse_number"]),
                "source_verse_label":row.get("source_verse_label",str(row["verse_number"])),
                "script":"hinglish-natural",
                "verse_text_hinglish":transliterate_text(hindi),
                "source_text_sha256":__import__("hashlib").sha256(hindi.encode("utf-8")).hexdigest()
            }
            f.write(json.dumps(record,ensure_ascii=False)+"\n")
            count+=1
    print(f"Generated {count:,} verse-aligned Hinglish draft records.")
    print("Review required: automatic schwa handling and biblical proper names may need correction.")
if __name__=="__main__":
    main()
