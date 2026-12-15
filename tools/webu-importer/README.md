# WEBU USFM importer — Walk with LORD

This importer is **dry-run by default** and never publishes Scripture. It parses the official WEBU USFM archive, validates book/chapter/verse structure, preserves source-only markers, and writes staging files plus a JSON report.

## Requirements
- Python 3.10+
- Original `engwebu_usfm.zip` from https://ebible.org/engwebu/
- For an actual import only: Supabase project URL and a service-role key kept on a trusted machine/server. Never put the service-role key in `VITE_*` variables, browser code, GitHub, or the ZIP.

## Step 1 — Apply the additive database migration
Run `supabase/phase2_webu_usfm_lossless_migration.sql` in Supabase SQL Editor **after** the original Phase 2 schema. It adds `verse_end_number` and `bible_verse_source_markers`; it does not drop or rewrite existing data or touch Phase 1.

The migration preserves USFM verse bridges as one source unit (`verse_number` = first label number, `verse_end_number` = last label number). It does not split wording across multiple verse numbers. Verse markers with explanatory notes are stored separately from Scripture text.

## Step 2 — Dry run (default)
From the project root:

```bash
python tools/webu-importer/import_webu.py --zip ./engwebu_usfm.zip --out ./webu-import-output
```

Outputs:
- `webu-validation-report.json`
- `webu-books.csv`
- `webu-staging-chapters.json`
- `webu-staging-verses.json`
- `webu-staging-markers.json`

A non-zero exit code means validation found issues. Do not import until the report has zero issues and is reviewed.

## Step 3 — Explicit import (still unpublished)
1. Apply the additive migration above.
2. Create exactly one `bible_versions` row with `code='WEBU'`, edition/source/attribution/license metadata, and `is_published=false`.
3. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the local shell only.
4. Run:

```bash
SUPABASE_URL='https://YOUR_PROJECT.supabase.co' SUPABASE_SERVICE_ROLE_KEY='YOUR_SERVICE_ROLE_KEY' \
python tools/webu-importer/import_webu.py --zip ./engwebu_usfm.zip --out ./webu-import-output --import-to-supabase --batch-size 500
```

The importer uses unique constraints and PostgREST `resolution=merge-duplicates` for repeat-safe batches. Every verse and source marker is written with `is_published=false`. The version row is never published or modified by the importer. If the version is already published, the importer stops.

## Release gate / limitations
- Current dry-run validates 81 unique book files, 1,402 chapters, 38,029 verse text units, and 29 source markers with zero structural parser issues.
- The 29 source markers comprise 23 omitted-by-source-note markers and 6 source-variant notes. These are not invented Scripture text.
- One actual text-bearing verse bridge is preserved as a single range unit; do not split its wording.
- Structural parsing is not a theological review, full USFM conformance certification, or independent PGP signature verification. The PGP signature has not been independently verified against a trusted key.
- Before public release, run the importer in dry-run on the exact archive, review representative samples against the official WEBU source, import only to staging/unpublished tables, then run database count and text-integrity checks. Publication requires a separate deliberate maintainer action after those checks.
- The importer populates a neutral book catalogue only. It does not create user-facing denomination categories or filters.
