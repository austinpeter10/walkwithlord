# Hinglish Bible Reader integration fix

## What changed

- The Bible Reader now selects `is_published` along with the published Bible edition metadata.
- Published IRVHIN editions use the normal Supabase read path in both local development and production.
- The local `/api/dev/*` preview routes remain reserved for an explicitly unpublished IRVHIN edition.
- Hinglish transliteration continues to load from `bible_verse_transliterations` using `script_code = hinglish-natural`.

## Why

The previous development-mode condition routed every IRVHIN selection through local preview endpoints. Those endpoints intentionally require `is_published = false`. After the Hindi edition and its verses were published, this prevented local development from loading the now-published Hindi verses and Hinglish transliterations.

## Database requirements

- `bible_versions` IRVHIN row has `is_published = true`.
- Its Hindi `bible_verses` rows have `is_published = true`.
- `bible_verse_transliterations` contains the corresponding `version_id`, `chapter_id`, `verse_number`, `script_code = hinglish-natural`, and `verse_text` rows.
- The public SELECT policy must continue to restrict transliterations to published versions and published source verses.

No database import or migration is required for this frontend fix.
