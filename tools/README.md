# Walk with LORD — data tools

This folder contains maintainer utilities for importing and validating Bible source data.
These scripts are **not required to serve the website at runtime**, except where the
application explicitly reads a retained data asset. Keep the existing paths unchanged
unless the application references have been checked.

## Contents

- `webu-importer/` — WEBU USFM parsers, database preparation SQL, and validation notes.
  `import_webu_supabase_v7.py` is the newer importer; `import_webu.py` is retained for
  compatibility/reference. Read that folder's README before running either.
- `hindi-importer/` — IRV Hindi import and validation scripts, plus post-import SQL.
- `hindi-importer/hinglish/` — Hinglish transliteration importer and its release candidate.
- `hinglish/` — separate, safer paginated Hinglish importer with dry-run-by-default
  behavior and explicit apply mode.

## Safety

- Never commit `.env`, `.env.local`, Supabase service-role/secret keys, or API credentials.
- Use credentials only in a trusted local shell or server environment.
- Do not run importers against production as a test. Use dry-run/staging first.
- Do not publish unreviewed Bible text or transliteration. Structural validation is not
  theological review or permission to publish.
- Preserve source attribution and license requirements for each Bible edition.

## Repository hygiene

Generated staging JSON/CSV exports and intermediate draft duplicates are intentionally
excluded from this GitHub maintenance folder. Regenerate them locally from the original
source archives when needed. The reviewed Hinglish release-candidate file is retained at
its existing path because application-side tooling may depend on that exact path.

See each subfolder README and validation report for source-specific details.
