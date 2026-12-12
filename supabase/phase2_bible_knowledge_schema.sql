-- Walk with LORD — Phase 2 Bible Knowledge Foundation
-- Additive migration: does NOT modify or drop Phase 1 tables.
-- Run this in Supabase SQL Editor after reviewing the schema.
--
-- Initial text source candidate: World English Bible (WEB).
-- Do not import until the exact WEB edition and canon profile are confirmed.
-- Scripture text must remain verbatim if it is to retain the WEB name.

create extension if not exists pgcrypto;

-- Translation/version metadata. Store exact source and license details per edition.
create table if not exists public.bible_versions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  language_code text not null,
  edition text,
  source_url text,
  license_name text,
  license_url text,
  attribution_text text,
  text_is_verbatim boolean not null default true,
  import_source_revision text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A canon is a named book collection used by a Christian tradition/community.
-- Do not assume that all Orthodox communities use one identical list.
create table if not exists public.bible_canons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  tradition text not null,
  description text,
  is_default boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists bible_canons_one_default_idx
  on public.bible_canons (is_default) where is_default = true;

-- Neutral book catalogue; canon membership is represented separately below.
create table if not exists public.bible_books (
  id uuid primary key default gen_random_uuid(),
  stable_code text not null unique,
  name_en text not null,
  abbreviation text,
  testament text not null check (testament in ('old','new','other')),
  display_order integer not null,
  created_at timestamptz not null default now()
);

-- Connects books to a canon, preserving each canon's own ordering.
create table if not exists public.bible_canon_books (
  canon_id uuid not null references public.bible_canons(id) on delete cascade,
  book_id uuid not null references public.bible_books(id) on delete restrict,
  canon_order integer not null,
  book_status text not null default 'canonical'
    check (book_status in ('canonical','deuterocanonical','appendix','not_included')),
  primary key (canon_id, book_id),
  unique (canon_id, canon_order)
);

-- Chapter structure is version-independent at this stage.
create table if not exists public.bible_chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.bible_books(id) on delete restrict,
  chapter_number integer not null check (chapter_number > 0),
  unique (book_id, chapter_number)
);

-- Verse wording belongs to a specific translation/version.
create table if not exists public.bible_verses (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.bible_versions(id) on delete restrict,
  chapter_id uuid not null references public.bible_chapters(id) on delete restrict,
  verse_number integer not null check (verse_number > 0),
  verse_text text not null,
  source_verse_label text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (version_id, chapter_id, verse_number)
);

create index if not exists bible_verses_lookup_idx
  on public.bible_verses (version_id, chapter_id, verse_number);

-- Related Scripture passages. Store references as structured verse IDs.
create table if not exists public.bible_cross_references (
  id uuid primary key default gen_random_uuid(),
  from_verse_id uuid not null references public.bible_verses(id) on delete cascade,
  to_verse_id uuid not null references public.bible_verses(id) on delete cascade,
  relationship_type text not null default 'related',
  explanation text,
  source_note text,
  is_published boolean not null default false,
  check (from_verse_id <> to_verse_id),
  unique (from_verse_id, to_verse_id, relationship_type)
);

create table if not exists public.bible_topics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  description_en text,
  is_published boolean not null default false
);

create table if not exists public.bible_verse_topics (
  verse_id uuid not null references public.bible_verses(id) on delete cascade,
  topic_id uuid not null references public.bible_topics(id) on delete cascade,
  relevance_note text,
  source_note text,
  is_published boolean not null default false,
  primary key (verse_id, topic_id)
);

-- Context/knowledge is explicitly labelled by type and source.
-- This is NOT Scripture text and must never be displayed as a Bible quotation.
create table if not exists public.bible_knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  entry_type text not null check (
    entry_type in ('person','place','event','historical_context',
                   'literary_context','theological_topic','book_intro')
  ),
  title text not null,
  summary text not null,
  body text,
  tradition_scope text not null default 'broad_christian',
  source_title text,
  source_url text,
  reviewed_by text,
  review_status text not null default 'draft'
    check (review_status in ('draft','reviewed','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bible_knowledge_references (
  knowledge_entry_id uuid not null
    references public.bible_knowledge_entries(id) on delete cascade,
  book_id uuid not null references public.bible_books(id) on delete restrict,
  chapter_number integer,
  verse_start integer,
  verse_end integer,
  reference_note text,
  primary key (
    knowledge_entry_id, book_id, chapter_number, verse_start, verse_end
  ),
  check (chapter_number is null or chapter_number > 0),
  check (verse_start is null or verse_start > 0),
  check (verse_end is null or verse_end >= verse_start)
);

-- Public/guest reading is allowed only for published material.
-- No INSERT/UPDATE/DELETE policies are granted to browser clients.
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'bible_versions','bible_canons','bible_books','bible_canon_books',
    'bible_chapters','bible_verses','bible_cross_references',
    'bible_topics','bible_verse_topics',
    'bible_knowledge_entries','bible_knowledge_references'
  ]
  loop
    execute format('alter table public.%I enable row level security', tbl);
  end loop;
end $$;

drop policy if exists "public can read published bible versions" on public.bible_versions;
create policy "public can read published bible versions"
  on public.bible_versions for select
  using (is_published = true);

drop policy if exists "public can read published canons" on public.bible_canons;
create policy "public can read published canons"
  on public.bible_canons for select
  using (is_published = true);

drop policy if exists "public can read bible book catalogue" on public.bible_books;
create policy "public can read bible book catalogue"
  on public.bible_books for select
  using (true);

drop policy if exists "public can read canon book membership" on public.bible_canon_books;
create policy "public can read canon book membership"
  on public.bible_canon_books for select
  using (
    exists (
      select 1 from public.bible_canons c
      where c.id = canon_id and c.is_published = true
    )
  );

drop policy if exists "public can read bible chapters" on public.bible_chapters;
create policy "public can read bible chapters"
  on public.bible_chapters for select
  using (true);

drop policy if exists "public can read published verses" on public.bible_verses;
create policy "public can read published verses"
  on public.bible_verses for select
  using (
    is_published = true and exists (
      select 1 from public.bible_versions v
      where v.id = version_id and v.is_published = true
    )
  );

drop policy if exists "public can read published cross references" on public.bible_cross_references;
create policy "public can read published cross references"
  on public.bible_cross_references for select
  using (is_published = true);

drop policy if exists "public can read published topics" on public.bible_topics;
create policy "public can read published topics"
  on public.bible_topics for select
  using (is_published = true);

drop policy if exists "public can read published verse topics" on public.bible_verse_topics;
create policy "public can read published verse topics"
  on public.bible_verse_topics for select
  using (is_published = true);

drop policy if exists "public can read published knowledge entries" on public.bible_knowledge_entries;
create policy "public can read published knowledge entries"
  on public.bible_knowledge_entries for select
  using (review_status = 'published');

drop policy if exists "public can read knowledge references" on public.bible_knowledge_references;
create policy "public can read knowledge references"
  on public.bible_knowledge_references for select
  using (
    exists (
      select 1 from public.bible_knowledge_entries k
      where k.id = knowledge_entry_id and k.review_status = 'published'
    )
  );

-- Important:
-- 1) Import Bible text only on the server/admin side.
-- 2) Never put the Supabase service-role key in VITE_* variables or browser code.
-- 3) Publish imported records only after validating book/chapter/verse counts,
--    source edition, text integrity and licensing metadata.
-- 4) Do not populate is_default until the product's default canon is explicitly
--    chosen. The schema supports multiple traditions and different book orders.
