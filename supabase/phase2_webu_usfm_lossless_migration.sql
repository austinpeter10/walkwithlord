-- Walk with LORD | Phase 2 | WEBU USFM representation extension
-- Additive only: does not drop/rename existing tables, columns, or Phase 1 objects.
-- Run after phase2_bible_knowledge_schema.sql. Imported content remains unpublished.

alter table public.bible_verses
  add column if not exists verse_end_number integer;

-- A normal verse has end = start. A USFM bridge such as 15-16 is stored
-- as ONE source text unit with start=15, end=16, and source_verse_label='15-16'.
-- Do not duplicate or split its wording into two invented verse texts.
update public.bible_verses
set verse_end_number = verse_number
where verse_end_number is null;

alter table public.bible_verses
  alter column verse_end_number set not null;

do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bible_verses_valid_verse_range'
      and conrelid = 'public.bible_verses'::regclass
  ) then
    alter table public.bible_verses
      add constraint bible_verses_valid_verse_range
      check (verse_end_number >= verse_number);
  end if;
end $$;

-- Source markers are not Scripture text. They preserve edition notes for
-- intentionally omitted verse labels, e.g. "omitted by the best authorities".
create table if not exists public.bible_verse_source_markers (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.bible_versions(id) on delete restrict,
  chapter_id uuid not null references public.bible_chapters(id) on delete restrict,
  source_verse_label text not null,
  marker_type text not null check (
    marker_type in ('omitted_by_source_note','source_variant_note','other_source_marker')
  ),
  source_note text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  unique (version_id, chapter_id, source_verse_label)
);

alter table public.bible_verse_source_markers enable row level security;
drop policy if exists "public can read published verse source markers"
  on public.bible_verse_source_markers;
create policy "public can read published verse source markers"
  on public.bible_verse_source_markers for select
  using (
    is_published = true and exists (
      select 1 from public.bible_versions v
      where v.id = version_id and v.is_published = true
    )
  );

create index if not exists bible_verse_source_markers_lookup_idx
  on public.bible_verse_source_markers(version_id, chapter_id, source_verse_label);

comment on column public.bible_verses.verse_end_number is
  'Inclusive end of source verse label; equals verse_number for ordinary verses. Preserves USFM verse bridges without splitting text.';
comment on table public.bible_verse_source_markers is
  'Non-Scripture source notes/markers such as intentionally omitted verse labels. Kept separate from Bible verse wording.';
