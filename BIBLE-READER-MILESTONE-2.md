# Walk with LORD — Bible Reader milestone 2

## Included
- Replaces `src/components/BibleReader.jsx`.
- Replaces `src/components/BibleReader.css`.
- Displays the 81-book catalogue grouped into Old Testament and New Testament.
- Loads chapter numbers from `bible_chapters` when a book is selected.
- Supports chapter selection and previous/next chapter navigation.
- Shows a clear unpublished-edition state instead of exposing WEBU text.
- Requests verse text only when a published version is available, and still filters verses by `is_published = true`.

## Important
- No Supabase schema or data changes.
- No publication status changes.
- No service-role key used in the browser.
- WEBU remains unpublished. Therefore, the reader should show the book and chapter navigation plus an unpublished notice, not Scripture text.

## Apply
Copy the two files into the matching locations in your existing project and replace the old files. Do not replace the whole project.
