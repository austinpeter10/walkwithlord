# WEBU validation report — 12 December 2026

**Dry-run result: PASS (structural parser checks). Publication: NOT APPROVED. Supabase import: NOT RUN.**

The original uploaded `engwebu_usfm.zip` was parsed directly. Archive SHA-256:

`157e0349fe3c1d74b09f9fb2b4de1eb86122ed6610658d5e2056fb304c901b04`

| Check | Result |
|---|---:|
| Scripture book files | 81 |
| Unique book codes | 81 |
| Chapter markers | 1,402 |
| Verse text units | 38,029 |
| Source markers preserved separately | 29 |
| Duplicate verse-start keys | 0 |
| Empty verse text units | 0 |
| Residual USFM control markers in parsed verse text | 0 |
| Structural parser issues | 0 |

Source markers: 23 `omitted_by_source_note` and 6 `source_variant_note`. These include explanatory edition notes and textual-variant notes. They are stored separately and must not be displayed as Scripture quotations.

One text-bearing verse bridge is preserved as a single source text unit with inclusive start/end verse numbers. Its wording is not artificially split or duplicated. Omitted/variant labels are preserved as markers rather than fabricated into text records.

## What this PASS means

The parser completed its current structural checks without missing/duplicate book codes, duplicate verse-start keys, empty verse text units, unsupported text-bearing verse labels, or leftover USFM control markers. The staging output is ready for human sampling and controlled database staging after the additive migration is applied.

## What this PASS does not mean

- No records have been inserted into Supabase by this validation run.
- No Scripture has been published.
- The PGP signature has not been independently verified against a trusted key.
- This is not a theological review or a complete certification of every USFM feature.
- Public release still requires representative source-to-output text comparisons and post-import database integrity checks.

The source checksum manifest was previously reported as matching in the initial archive inspection. This does not substitute for independent signature verification.
