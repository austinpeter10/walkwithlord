-- Read-only verification for IRVHIN after an approved import.
SELECT
  v.code,
  v.is_published,
  COUNT(bv.id) AS verse_count,
  COUNT(DISTINCT bv.chapter_id) AS chapters_with_verses,
  COUNT(DISTINCT bb.id) AS books_with_verses
FROM public.bible_versions v
LEFT JOIN public.bible_verses bv ON bv.version_id = v.id
LEFT JOIN public.bible_chapters bc ON bc.id = bv.chapter_id
LEFT JOIN public.bible_books bb ON bb.id = bc.book_id
WHERE v.code IN ('IRVHIN', 'WEBU')
GROUP BY v.code, v.is_published
ORDER BY v.code;

-- Expected after Hindi import, before publication:
-- IRVHIN: is_published=false, verse_count=31104
-- WEBU:   is_published=true,  verse_count=38029
