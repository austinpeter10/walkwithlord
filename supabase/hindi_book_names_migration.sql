-- Walk with LORD: localized Bible book names (additive, safe for existing WEBU data)
-- Run only after reviewing. This migration does not publish or alter Scripture.
create table if not exists public.bible_book_names (
  book_id uuid not null references public.bible_books(id) on delete cascade,
  language_code text not null,
  name text not null,
  abbreviation text,
  primary key (book_id, language_code)
);
alter table public.bible_book_names enable row level security;
drop policy if exists "Published Bible book names are readable" on public.bible_book_names;
create policy "Published Bible book names are readable"
on public.bible_book_names for select
to anon, authenticated
using (
  exists (
    select 1
    from public.bible_books b
    join public.bible_verses v on v.chapter_id in (
      select c.id from public.bible_chapters c where c.book_id = b.id
    )
    join public.bible_versions bv on bv.id = v.version_id
    where b.id = bible_book_names.book_id
      and bv.is_published = true
      and v.is_published = true
  )
);
grant select on public.bible_book_names to anon, authenticated;
