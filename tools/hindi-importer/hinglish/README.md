# Walk with LORD — Natural Hinglish Bible data package

## What this package contains
- `hindi-hinglish-draft.jsonl`: 31,104 Natural Hinglish draft rows, one for each IRVHIN verse position.
- `generate_hinglish.py`: reproducible, dependency-free transliteration generator.
- `bible_verse_transliterations.sql`: creates a separate transliteration table with published-edition read policy.
- `import_hinglish_to_supabase.py`: optional batch importer. It never changes `bible_versions` or `bible_verses`.
- `validation-report.json`: structural counts and limitations.

## Important quality note
This is a deterministic Romanization draft, not a human-reviewed transliteration. Natural Hinglish spelling is not fully standardized. The generator preserves verse positions and punctuation but cannot reliably infer every spoken schwa, proper-name spelling, or preferred biblical term. Do not publish this layer until Hindi-speaking reviewers have checked it against the original IRV Hindi. The original Hindi text is never modified.

## Step 1 — Apply the database migration
In Supabase SQL Editor, run `bible_verse_transliterations.sql`.
This creates a new table only. It does not publish IRVHIN, alter WEBU, or modify original Hindi verses.

## Step 2 — Review the draft
Open `hindi-hinglish-draft.jsonl` in an editor or use the sample in `validation-report.json`.
Compare against `hindi-staging-verses.json` from your existing Hindi import output. Corrected spellings should be made in the JSONL before importing.

## Step 3 — Configure importer locally
Use your local `.env` (never commit or share it):
```
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SECRET_KEY
```
For an `sb_secret_...` key, the script sends it as the Supabase `apikey` and bearer token. If your project uses a legacy service-role JWT, use that value instead.

## Step 4 — Dry run
From the project terminal:
```
python tools/hindi-importer/hinglish/import_hinglish_to_supabase.py --input tools/hindi-importer/hinglish/hindi-hinglish-draft.jsonl --dry-run
```
No database writes occur in dry-run mode.

## Step 5 — Import after review
Only after the SQL migration and human review:
```
python tools/hindi-importer/hinglish/import_hinglish_to_supabase.py --input tools/hindi-importer/hinglish/hindi-hinglish-draft.jsonl
```
This upserts only into `bible_verse_transliterations`. It does not publish the Bible edition.

## License and attribution
The source IRV Hindi edition is distributed under CC BY-SA 4.0. This derived transliteration should retain the source attribution and be distributed under the same license. Preserve the copyright notice and identify this as a derived Roman-script transliteration. Review the original `copr.htm` and copyright page before public release:
https://ebible.org/details.php?id=hin2017
https://ebible.org/hin2017/copyright.htm
https://creativecommons.org/licenses/by-sa/4.0/

## UI integration
The source archive used to prepare this package predates the currently installed local-preview changes. Do not overwrite your current `BibleReader.jsx` with an older copy. After the data layer is staged, provide the current `src/components/BibleReader.jsx` from your working project so the Hinglish display toggle can be merged without undoing the local Hindi preview.
