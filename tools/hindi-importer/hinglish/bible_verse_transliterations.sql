-- Walk with LORD: separate Natural Hinglish display layer.
-- Apply only after reviewing the generated transliteration draft.
create table if not exists public.bible_verse_transliterations (
  version_id uuid not null references public.bible_versions(id) on delete cascade,
  chapter_id uuid not null references public.bible_chapters(id) on delete cascade,
  verse_number integer not null check (verse_number > 0),
  script_code text not null check (script_code = 'hinglish-natural'),
  verse_text text not null,
  source_text_sha256 text not null,
  created_at timestamptz not null default now(),
  primary key (version_id, chapter_id, verse_number, script_code)
);

create index if not exists bible_verse_transliterations_lookup_idx
  on public.bible_verse_transliterations(version_id, chapter_id, verse_number);

alter table public.bible_verse_transliterations enable row level security;

drop policy if exists "Published Bible transliterations are readable" on public.bible_verse_transliterations;
create policy "Published Bible transliterations are readable"
on public.bible_verse_transliterations
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.bible_versions v
    join public.bible_verses bv
      on bv.version_id = v.id
     and bv.chapter_id = bible_verse_transliterations.chapter_id
     and bv.verse_number = bible_verse_transliterations.verse_number
    where v.id = bible_verse_transliterations.version_id
      and v.is_published = true
      and bv.is_published = true
  )
);

grant select on public.bible_verse_transliterations to anon, authenticated;
grant select, insert, update, delete on public.bible_verse_transliterations to service_role;
