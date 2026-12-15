# Walk with LORD — Bible data tools

This folder contains source tools for maintaining Bible editions and the optional Hinglish transliteration data. These tools are **not required to run the React/Vite frontend or Express API**.

## Contents

### `webu-importer/`
- `import_webu_supabase_v7.py` — current WEBU importer (Python 3.10+, standard library only).
- `import_webu.py` — earlier WEBU importer retained for compatibility/reference; prefer v7 for new controlled work.
- `prepare-webu-version.sql` — WEBU setup SQL.
- `README.md`, `VALIDATION-STATUS.md` — usage, safety gates and validation history.
- `webu-books.csv`, `webu-validation-report.json` — small reference/validation files.

The large generated WEBU staging JSON files are intentionally excluded. Recreate them by running the importer in dry-run mode against the original `engwebu_usfm.zip`, which should be stored outside this repository.

### `hindi-importer/`
- `import_hindi.py` and `import_irvh_hindi.py` — Hindi import implementations retained because they are separate scripts with different parsing/import logic. Review their README and use the workflow that matches the source archive.
- `validate_hindi.py` — dry-run validator/staging exporter.
- `VERIFY-AFTER-IMPORT.sql` — post-import checks.
- `validation-report.json` — compact validation summary.

### `hindi-importer/hinglish/`
- `generate_hinglish.py` — deterministic Romanization draft generator.
- `import_hinglish_to_supabase.py` — optional importer for the separate transliteration table.
- `bible_verse_transliterations.sql` — additive schema/policy SQL.
- `release-candidate-v1/hindi-hinglish-release-candidate-v1.jsonl` — retained because the local Express preview may read this exact path.
- README and validation reports.

## Not included

Generated staging exports, large intermediate JSON files, duplicate copies of scripts/SQL/JSONL, Python caches, and temporary outputs were removed. They can be regenerated where applicable.

## Safety rules

- Run validators/dry-runs before any import.
- Never put Supabase service-role or secret keys in GitHub, browser code, or `VITE_` variables.
- Keep secrets in a private local environment or trusted server environment.
- Do not rerun an importer against the production database merely to test it.
- Importing data does not publish a Bible edition. Publication must be a separate, deliberate review and release step.
- Hinglish transliteration is a draft unless human-reviewed; do not describe it as an approved translation.
- Check the source edition's licence and attribution obligations before redistributing derived data.
