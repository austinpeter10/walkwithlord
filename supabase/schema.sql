-- Optional cloud persistence schema. Apply in Supabase SQL editor.
-- IMPORTANT: RLS prevents other users from reading rows. Supabase project
-- owners/service-role holders can still technically access database contents.
-- Do not promise administrator-proof confidentiality with ordinary hosted DB.
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_language text not null default 'en' check (preferred_language in ('en','hi','both')),
  created_at timestamptz not null default now()
);
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Conversation',
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.prayer_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null default 'prayer',
  body text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.faith_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.user_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  memory text not null,
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.prayer_entries enable row level security;
alter table public.faith_moments enable row level security;
alter table public.user_memories enable row level security;

create policy "profile owner only" on public.user_profiles for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "conversation owner only" on public.conversations for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "prayer owner only" on public.prayer_entries for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "faith moment owner only" on public.faith_moments for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "memory owner only" on public.user_memories for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- For a stricter privacy design, encrypt private content client-side before
-- inserting it. Keep encryption keys under the user's control and do not
-- expose the Supabase service-role key to the browser.
