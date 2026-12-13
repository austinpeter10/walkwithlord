# Bible Reader milestone 1

This update adds a Bible Reader page to the existing sidebar and connects it to the existing Supabase browser client.

## Safety / publication behavior
- The reader only queries `bible_versions` where `is_published = true`.
- Verse queries also require `bible_verses.is_published = true`.
- WEBU remains unpublished, so the reader intentionally displays the preparation notice instead of exposing the imported text.
- No database schema, database rows, service-role key, or publication status is changed by this code.

## Files changed
- `src/App.jsx`
- `src/components/BibleReader.jsx` (new)
- `src/components/BibleReader.css` (new)

## Next checks
1. Run `npm install` if dependencies are not installed.
2. Ensure the frontend `.env` contains only the Supabase project URL and publishable/anon key.
3. Run `npm run dev`.
4. Complete onboarding and choose **Read the Bible** in the sidebar.
5. Confirm the WEBU-not-published notice appears. Do not publish WEBU yet.
