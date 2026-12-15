-- Walk with LORD | Phase 3 - Bible Learning Foundation
-- Additive migration. Does not modify Bible text, editions, transliterations,
-- existing Phase 1 tables, or the Phase 2 Bible content tables.
-- Run in Supabase SQL Editor after reviewing this migration.

create extension if not exists pgcrypto;

create table if not exists public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  sort_order integer not null default 0,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.learning_path_content (
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  language_code text not null check (language_code in ('en','hi','hinglish')),
  title text not null,
  description text not null,
  status text not null default 'draft' check (status in ('draft','reviewed','published')),
  reviewed_by text,
  reviewed_at timestamptz,
  primary key (path_id, language_code)
);

create table if not exists public.learning_lessons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  estimated_minutes integer not null default 8 check (estimated_minutes between 1 and 180),
  status text not null default 'draft' check (status in ('draft','reviewed','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.learning_path_lessons (
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  lesson_id uuid not null references public.learning_lessons(id) on delete cascade,
  lesson_order integer not null check (lesson_order > 0),
  primary key (path_id, lesson_id),
  unique (path_id, lesson_order)
);

-- Lesson content is deliberately separate by language. body_json is structured
-- lesson material, not Scripture. Bible quotations must be loaded from bible_verses.
create table if not exists public.learning_lesson_content (
  lesson_id uuid not null references public.learning_lessons(id) on delete cascade,
  language_code text not null check (language_code in ('en','hi','hinglish')),
  title text not null,
  short_description text not null,
  body_json jsonb not null default '{}'::jsonb,
  reflection_questions jsonb not null default '[]'::jsonb,
  optional_prayer text,
  status text not null default 'draft' check (status in ('draft','reviewed','published')),
  reviewed_by text,
  reviewed_at timestamptz,
  primary key (lesson_id, language_code),
  check (jsonb_typeof(body_json) = 'object'),
  check (jsonb_typeof(reflection_questions) = 'array')
);

create table if not exists public.learning_lesson_scripture_refs (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.learning_lessons(id) on delete cascade,
  book_id uuid not null references public.bible_books(id) on delete restrict,
  chapter_number integer not null check (chapter_number > 0),
  verse_start integer not null check (verse_start > 0),
  verse_end integer not null check (verse_end >= verse_start),
  reference_role text not null default 'study' check (reference_role in ('key','supporting','study','further_reading')),
  explanation text,
  sort_order integer not null default 0,
  unique (lesson_id, book_id, chapter_number, verse_start, verse_end, reference_role)
);

create table if not exists public.learning_topic_content (
  topic_id uuid not null references public.bible_topics(id) on delete cascade,
  language_code text not null check (language_code in ('en','hi','hinglish')),
  title text not null,
  description text not null,
  study_guide_json jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','reviewed','published')),
  reviewed_by text,
  reviewed_at timestamptz,
  primary key (topic_id, language_code),
  check (jsonb_typeof(study_guide_json) = 'object')
);

create table if not exists public.learning_topic_scripture_refs (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.bible_topics(id) on delete cascade,
  book_id uuid not null references public.bible_books(id) on delete restrict,
  chapter_number integer not null check (chapter_number > 0),
  verse_start integer not null check (verse_start > 0),
  verse_end integer not null check (verse_end >= verse_start),
  reference_role text not null default 'study' check (reference_role in ('key','supporting','study','further_reading')),
  explanation text,
  sort_order integer not null default 0,
  unique (topic_id, book_id, chapter_number, verse_start, verse_end, reference_role)
);

create index if not exists learning_path_lessons_order_idx
  on public.learning_path_lessons(path_id, lesson_order);
create index if not exists learning_lesson_refs_lookup_idx
  on public.learning_lesson_scripture_refs(lesson_id, sort_order);
create index if not exists learning_topic_refs_lookup_idx
  on public.learning_topic_scripture_refs(topic_id, sort_order);

-- Public/guest clients can only read content explicitly published at both levels.
-- No browser write policies are created. Authoring is an administrative workflow.
do $$
declare t text;
begin
  foreach t in array array[
    'learning_paths','learning_path_content','learning_lessons',
    'learning_path_lessons','learning_lesson_content',
    'learning_lesson_scripture_refs','learning_topic_content',
    'learning_topic_scripture_refs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

drop policy if exists "published learning paths are readable" on public.learning_paths;
create policy "published learning paths are readable" on public.learning_paths
  for select to anon, authenticated using (status = 'published');

drop policy if exists "published path translations are readable" on public.learning_path_content;
create policy "published path translations are readable" on public.learning_path_content
  for select to anon, authenticated using (
    status = 'published' and exists (
      select 1 from public.learning_paths p
      where p.id = path_id and p.status = 'published'
    )
  );

drop policy if exists "published lessons are readable" on public.learning_lessons;
create policy "published lessons are readable" on public.learning_lessons
  for select to anon, authenticated using (status = 'published');

drop policy if exists "published path lesson order is readable" on public.learning_path_lessons;
create policy "published path lesson order is readable" on public.learning_path_lessons
  for select to anon, authenticated using (
    exists (select 1 from public.learning_paths p where p.id = path_id and p.status = 'published')
    and exists (select 1 from public.learning_lessons l where l.id = lesson_id and l.status = 'published')
  );

drop policy if exists "published lesson translations are readable" on public.learning_lesson_content;
create policy "published lesson translations are readable" on public.learning_lesson_content
  for select to anon, authenticated using (
    status = 'published' and exists (
      select 1 from public.learning_lessons l where l.id = lesson_id and l.status = 'published'
    )
  );

drop policy if exists "published lesson scripture refs are readable" on public.learning_lesson_scripture_refs;
create policy "published lesson scripture refs are readable" on public.learning_lesson_scripture_refs
  for select to anon, authenticated using (
    exists (select 1 from public.learning_lessons l where l.id = lesson_id and l.status = 'published')
  );

drop policy if exists "published topic translations are readable" on public.learning_topic_content;
create policy "published topic translations are readable" on public.learning_topic_content
  for select to anon, authenticated using (
    status = 'published' and exists (
      select 1 from public.bible_topics t where t.id = topic_id and t.is_published = true
    )
  );

drop policy if exists "published topic scripture refs are readable" on public.learning_topic_scripture_refs;
create policy "published topic scripture refs are readable" on public.learning_topic_scripture_refs
  for select to anon, authenticated using (
    exists (select 1 from public.bible_topics t where t.id = topic_id and t.is_published = true)
  );

grant select on public.learning_paths, public.learning_path_content,
  public.learning_lessons, public.learning_path_lessons,
  public.learning_lesson_content, public.learning_lesson_scripture_refs,
  public.learning_topic_content, public.learning_topic_scripture_refs
  to anon, authenticated;

grant select, insert, update, delete on public.learning_paths,
  public.learning_path_content, public.learning_lessons,
  public.learning_path_lessons, public.learning_lesson_content,
  public.learning_lesson_scripture_refs, public.learning_topic_content,
  public.learning_topic_scripture_refs to service_role;

-- Seed a draft beginner pathway and lesson outline. Nothing is published.
insert into public.learning_paths (slug, sort_order, status)
values ('christianity-from-the-beginning', 1, 'draft')
on conflict (slug) do nothing;

insert into public.learning_path_content (path_id, language_code, title, description, status)
select id, 'en', 'Start from the Beginning',
       'A guided introduction to Christianity, the Bible, Jesus, salvation, prayer and Christian living.', 'draft'
from public.learning_paths where slug = 'christianity-from-the-beginning'
on conflict (path_id, language_code) do nothing;

insert into public.learning_lessons (slug, estimated_minutes, status) values
 ('who-is-god',8,'draft'),
 ('understanding-creation',8,'draft'),
 ('what-is-the-bible',8,'draft'),
 ('who-is-jesus-christ',10,'draft'),
 ('why-jesus-came',10,'draft'),
 ('understanding-sin',8,'draft'),
 ('understanding-salvation',10,'draft'),
 ('death-and-resurrection-of-jesus',10,'draft'),
 ('faith-repentance-and-forgiveness',10,'draft'),
 ('the-holy-spirit-and-prayer',10,'draft')
on conflict (slug) do nothing;

insert into public.learning_path_lessons (path_id, lesson_id, lesson_order)
select p.id, l.id, x.lesson_order
from public.learning_paths p
cross join (values
 ('who-is-god',1),('understanding-creation',2),('what-is-the-bible',3),
 ('who-is-jesus-christ',4),('why-jesus-came',5),('understanding-sin',6),
 ('understanding-salvation',7),('death-and-resurrection-of-jesus',8),
 ('faith-repentance-and-forgiveness',9),('the-holy-spirit-and-prayer',10)
) as x(slug, lesson_order)
join public.learning_lessons l on l.slug = x.slug
where p.slug = 'christianity-from-the-beginning'
on conflict (path_id, lesson_id) do nothing;

-- Scripture reference suggestions for curriculum authors; these are references,
-- not quotations or finished theological explanations. Add only where the book exists.
insert into public.learning_lesson_scripture_refs
  (lesson_id, book_id, chapter_number, verse_start, verse_end, reference_role, sort_order)
select l.id, b.id, x.ch, x.vs, x.ve, x.role, x.ord
from (values
 ('who-is-god','PSA',90,1,2,'key',1),
 ('who-is-god','ISA',40,28,31,'supporting',2),
 ('understanding-creation','GEN',1,1,5,'key',1),
 ('understanding-creation','PSA',19,1,4,'supporting',2),
 ('what-is-the-bible','2TI',3,14,17,'key',1),
 ('who-is-jesus-christ','JHN',1,1,14,'key',1),
 ('who-is-jesus-christ','COL',1,15,20,'supporting',2),
 ('why-jesus-came','LUK',19,1,10,'key',1),
 ('why-jesus-came','MRK',10,42,45,'supporting',2),
 ('understanding-sin','ROM',3,21,26,'key',1),
 ('understanding-salvation','EPH',2,1,10,'key',1),
 ('understanding-salvation','JHN',3,16,17,'supporting',2),
 ('death-and-resurrection-of-jesus','1CO',15,1,8,'key',1),
 ('faith-repentance-and-forgiveness','EPH',4,25,32,'supporting',1),
 ('faith-repentance-and-forgiveness','LUK',15,11,32,'key',2),
 ('the-holy-spirit-and-prayer','ACT',2,1,13,'key',1),
 ('the-holy-spirit-and-prayer','LUK',11,1,13,'supporting',2)
) as x(lesson_slug, book_code, ch, vs, ve, role, ord)
join public.learning_lessons l on l.slug = x.lesson_slug
join public.bible_books b on b.stable_code = x.book_code
on conflict do nothing;

-- Seed draft topic catalogue entries. Existing published topics are not changed.
insert into public.bible_topics (slug, name_en, description_en, is_published) values
 ('love','Love','Explore love as taught throughout Scripture.',false),
 ('forgiveness','Forgiveness','Study forgiveness, mercy and reconciliation in Scripture.',false),
 ('faith','Faith','Explore trust, faithfulness and living by faith.',false),
 ('prayer','Prayer','Study prayer, listening, worship and dependence on God.',false),
 ('salvation','Salvation','Explore the biblical teaching about grace and salvation.',false),
 ('fear-and-anxiety','Fear and Anxiety','Study biblical passages about fear, courage, peace and trust.',false),
 ('wisdom','Wisdom','Explore biblical wisdom and discernment.',false),
 ('patience','Patience','Study patience, perseverance and endurance.',false),
 ('hope','Hope','Explore hope in God and the promises of Scripture.',false),
 ('purpose','Purpose','Study calling, service and faithful living.',false),
 ('marriage-and-family','Marriage and Family','Explore biblical teaching about family relationships.',false),
 ('temptation','Temptation','Study temptation, testing and resisting evil.',false)
on conflict (slug) do nothing;

-- Deliberately do not create user progress here. Phase 5 will add account-linked
-- synchronization; Phase 3 can first use guest/local progress without login.
