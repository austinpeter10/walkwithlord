# Localized Scripture reference labels

The Learning Hub now reads localized Bible book display names from `public.bible_book_names`.

- English uses `bible_books.name_en` as the canonical fallback.
- Hindi uses `bible_book_names.language_code = 'hi'`.
- Hinglish uses `bible_book_names.language_code = 'hinglish'`.

The underlying reference navigation continues to use the canonical book stable code, chapter number, and verse range. No Bible verse data or import scripts are changed by this UI fix.

## Supabase requirements

The table must be readable by the client for the selected language. The expected current catalogue is 66 Hindi names and 66 Hinglish names.

## QA

1. Open a Hindi lesson and confirm references such as `इब्रानियों 11:1–6`.
2. Open a Hinglish lesson and confirm references such as `Ibraniyon 11:1–6`.
3. Open an English lesson and confirm references such as `Hebrews 11:1–6`.
4. Click each reference and confirm the same canonical passage opens in the selected Bible edition/script.
