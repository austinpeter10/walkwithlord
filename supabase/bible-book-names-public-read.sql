-- Safe public read access to localized book labels only.
-- This does not expose unpublished Bible verse text or change publication status.
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.bible_book_names TO anon, authenticated;

ALTER TABLE public.bible_book_names ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public can read localized bible book names" ON public.bible_book_names;
CREATE POLICY "public can read localized bible book names"
  ON public.bible_book_names
  FOR SELECT
  TO anon, authenticated
  USING (true);
