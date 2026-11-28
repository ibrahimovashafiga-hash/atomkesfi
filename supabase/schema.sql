-- ============================================================================
-- AtomKəşf — Supabase Database Schema (Google OAuth + Leaderboard + Journal)
-- ============================================================================
-- Bu SQL skriptini Supabase Dashboard -> SQL Editor bölməsində icra edin.
-- İdempotentdir (təkrar icra edildikdə xəta vermir).
-- ============================================================================

-- 1. Private schema for SECURITY DEFINER trigger functions (never exposed via Data API)
create schema if not exists private;

-- 2. Public Profiles table (stores student progress & public leaderboard stats)
-- Qeyd: Məxfilik üçün istifadəçinin e-poçt ünvanı bu cədvəldə saxlanılmır;
-- yalnız auth.users daxilində qalır.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default 'Gənc Kimyaçı',
  avatar_url text,
  grade text not null default '7B',
  school text not null default 'Bakı 132-134 nömrəli Təhsil Kompleksi',
  xp bigint not null default 0,
  discoveries_count integer not null default 0,
  unlocked_ids text[] not null default '{}'::text[],
  bonus_unlocked_ids text[] not null default '{}'::text[],
  quiz_answers jsonb not null default '{}'::jsonb,
  latest_achievement text not null default 'Laboratoriyaya Qoşuldu',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Idempotent constraints on public.profiles
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_xp_non_negative'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_xp_non_negative check (xp >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_discoveries_non_negative'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_discoveries_non_negative check (discoveries_count >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_name_length'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_name_length check (char_length(trim(full_name)) between 1 and 80);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_grade_valid'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_grade_valid check (grade in ('7A', '7B', '8A', '8B', 'Digər'));
  end if;
end $$;

-- 3. Laboratory Journal table (Müəllim Paneli üçün təcrübə qeydləri)
create table if not exists public.lab_journal (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  student_name text not null,
  grade text not null default '7B',
  compound text not null,
  bond_type text not null,
  xp integer not null default 0,
  status text not null default 'Təsdiqlənib ✅',
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'lab_journal_xp_non_negative'
      and conrelid = 'public.lab_journal'::regclass
  ) then
    alter table public.lab_journal
      add constraint lab_journal_xp_non_negative check (xp >= 0);
  end if;
end $$;

-- 4. Performance Indexes (Leaderboard sorting & RLS FK lookups)
create index if not exists idx_profiles_leaderboard
  on public.profiles (xp desc, discoveries_count desc, updated_at asc);

create index if not exists idx_profiles_grade_leaderboard
  on public.profiles (grade, xp desc, discoveries_count desc);

create index if not exists idx_lab_journal_user_id
  on public.lab_journal (user_id);

create index if not exists idx_lab_journal_created_at
  on public.lab_journal (created_at desc);

-- 5. Explicit Data API Privileges
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.lab_journal to authenticated;
grant usage, select on sequence public.lab_journal_id_seq to authenticated;

-- 6. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.lab_journal enable row level security;

-- Profiles policies
drop policy if exists "Authenticated users can view leaderboard profiles" on public.profiles;
create policy "Authenticated users can view leaderboard profiles"
  on public.profiles
  for select
  to authenticated
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Lab journal policies
drop policy if exists "Authenticated users can view lab journal" on public.lab_journal;
create policy "Authenticated users can view lab journal"
  on public.lab_journal
  for select
  to authenticated
  using (true);

drop policy if exists "Users can insert their own lab journal entries" on public.lab_journal;
create policy "Users can insert their own lab journal entries"
  on public.lab_journal
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- 7. Automatic updated_at trigger
create or replace function private.set_profiles_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function private.set_profiles_updated_at() from public, anon, authenticated;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function private.set_profiles_updated_at();

-- 8. Auto-create profile when a user signs up via Google OAuth
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Gənc Kimyaçı'
  );
  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, left(v_name, 80), v_avatar)
  on conflict (id) do update
    set avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);

  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();
