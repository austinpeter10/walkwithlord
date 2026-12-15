# IRV Hindi importer

This folder contains the Hindi source importer, validation utility, post-import verification
SQL, and validation report.

## Files
- `import_irvh_hindi.py` — IRV Hindi-specific importer.
- `import_hindi.py` — alternate/general Hindi importer retained for compatibility.
- `validate_hindi.py` — structural validation utility.
- `VERIFY-AFTER-IMPORT.sql` — post-import database checks.
- `validation-report.json` — recorded validation summary.
- `hinglish/` — separate Roman-script transliteration workflow and release candidate.

Run `--help` on a script before use and inspect its README. Use a local trusted environment
for credentials. Never commit `.env` or service-role/secret keys.

The source IRV Hindi edition is distributed under CC BY-SA 4.0. Preserve attribution and
share-alike requirements. Structural validation does not constitute theological review
or approval to publish.
