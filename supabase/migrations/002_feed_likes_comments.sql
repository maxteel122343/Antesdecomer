-- ============================================================================
-- Migration 002: TikTok-style Multi-User Feed, Likes, Decisors & Replies
-- ============================================================================

-- Add author & engagement columns to food_scans so scans act as feed posts
alter table public.food_scans
  add column if not exists author_name text not null default 'Comunidade',
  add column if not exists author_handle text not null default '@comunidade',
  add column if not exists likes_count integer not null default 0,
  add column if not exists comments_count integer not null default 0,
  add column if not exists calories_kcal integer,
  add column if not exists sodium_mg integer;

-- Add likes_count to comments
alter table public.comments
  add column if not exists likes_count integer not null default 0;

-- 1. Post Likes (curtidas em posts do feed TikTok)
create table if not exists public.post_likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, post_id)
);

-- 2. Comment Likes (curtidas em comentários individuais)
create table if not exists public.comment_likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, comment_id)
);

-- 3. Comment Decisors (registro de quem marcou "é um decisor?")
create table if not exists public.comment_decisors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  author_name text not null default 'Usuário',
  created_at timestamptz not null default now(),
  unique (user_id, comment_id)
);

-- Enable RLS on all new tables
alter table public.post_likes enable row level security;
alter table public.comment_likes enable row level security;
alter table public.comment_decisors enable row level security;

-- Policies for post_likes
create policy "post_likes_select_all" on public.post_likes
  for select using (true);
create policy "post_likes_insert_own" on public.post_likes
  for insert with check (auth.uid() = user_id);
create policy "post_likes_delete_own" on public.post_likes
  for delete using (auth.uid() = user_id);

-- Policies for comment_likes
create policy "comment_likes_select_all" on public.comment_likes
  for select using (true);
create policy "comment_likes_insert_own" on public.comment_likes
  for insert with check (auth.uid() = user_id);
create policy "comment_likes_delete_own" on public.comment_likes
  for delete using (auth.uid() = user_id);

-- Policies for comment_decisors
create policy "comment_decisors_select_all" on public.comment_decisors
  for select using (true);
create policy "comment_decisors_insert_own" on public.comment_decisors
  for insert with check (auth.uid() = user_id);
create policy "comment_decisors_delete_own" on public.comment_decisors
  for delete using (auth.uid() = user_id);

-- Allow authenticated users to update post likes_count / comments_count
create policy "food_scans_update_engagement" on public.food_scans
  for update using (auth.role() = 'authenticated');

-- Realtime for likes and scans
alter publication supabase_realtime add table public.post_likes;
alter publication supabase_realtime add table public.comment_likes;
