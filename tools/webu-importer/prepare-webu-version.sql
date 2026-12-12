-- Run once in Supabase SQL Editor after reviewing the source attribution.
-- This creates only unpublished translation metadata. It imports NO books, chapters or verses.
insert into public.bible_versions (
  code, name, language_code, edition, source_url,
  license_name, license_url, attribution_text,
  text_is_verbatim, import_source_revision, is_published
)
values (
  'WEBU',
  'World English Bible Updated',
  'en',
  'WEBU — source archive generated 8 Dec 2026 from source files dated 7 Dec 2026',
  'https://ebible.org/engwebu/',
  'Public Domain (eBible.org source statement)',
  'https://ebible.org/engwebu/copyright.htm',
  'World English Bible Updated (WEBU), sourced from eBible.org. The World English Bible text is public domain. “World English Bible” is a trademark of eBible.org. Text is reproduced verbatim; no implication of official endorsement.',
  true,
  'engwebu_usfm.zip SHA-256: 157e0349fc3e1d74b09f9fb2b4de1eb86122ed6610658d5e2056fb304c901b04',
  false
)
on conflict (code) do update set
  name = excluded.name,
  language_code = excluded.language_code,
  edition = excluded.edition,
  source_url = excluded.source_url,
  license_name = excluded.license_name,
  license_url = excluded.license_url,
  attribution_text = excluded.attribution_text,
  text_is_verbatim = excluded.text_is_verbatim,
  import_source_revision = excluded.import_source_revision,
  is_published = false,
  updated_at = now();
