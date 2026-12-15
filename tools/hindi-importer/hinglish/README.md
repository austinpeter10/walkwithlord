# Walk with LORD — Hinglish transliteration release candidate

This folder contains the Hinglish transliteration importer, its validation summary, and
the retained release-candidate JSONL data file.

## Important quality and publication note

The transliteration is derived from IRV Hindi and must be reviewed by qualified
Hindi-speaking reviewers before public publication. Romanization conventions and
biblical terminology may need editorial decisions. A validation report only describes
structural checks; it is not theological or linguistic approval.

## Importer

The importer in this folder is retained for compatibility with the original workflow.
Read its command-line help and inspect its behavior before use. Do not run it against
production merely to test it. Keep Supabase service-role/secret credentials outside
GitHub and outside browser-exposed `VITE_*` variables.

A separate paginated, dry-run-by-default importer is retained at
`tools/hinglish/import_hinglish_to_supabase.py`.

## Retained data path

`release-candidate-v1/hindi-hinglish-release-candidate-v1.jsonl`

This exact path is retained because application-side tooling may refer to it. Do not
rename or move it without checking references in the application/backend.

## Attribution

The source IRV Hindi edition is distributed under CC BY-SA 4.0. Preserve the source
attribution, identify this as a derived Roman-script transliteration, and follow the
same share-alike terms. Review the source copyright page before public release:
https://ebible.org/details.php?id=hin2017
https://ebible.org/hin2017/copyright.htm
https://creativecommons.org/licenses/by-sa/4.0/
