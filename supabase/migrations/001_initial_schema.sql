-- ============================================================================
-- Escanear Alimento - Schema Inicial Supabase (Postgres + Auth + Storage + RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Profiles (vinculado ao auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Usuário',
  avatar_url text,
  points integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Foods (catálogo unificado de alimentos)
create table if not exists public.foods (
  id text primary key,
  name text not null,
  description text,
  image_url text,
  ingredients text[] not null default '{}',
  nutrition_tags text[] not null default '{}',
  calories_kcal integer,
  sodium_mg integer,
  open_food_facts_code text,
  usda_fdc_id text,
  created_at timestamptz not null default now()
);

-- 3. Food Scans (histórico de fotos escaneadas + Cloudflare Workers AI)
create table if not exists public.food_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  food_id text references public.foods(id) on delete set null,
  detected_name text not null,
  image_url text,
  detected_ingredients text[] not null default '{}',
  nutrition_tags text[] not null default '{}',
  ai_description text,
  resnet_labels text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 4. Comments (Críticos, Alertas, Positivos + respostas aninhadas + Decisor)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  food_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  category text not null check (category in ('critical', 'alert', 'positive')),
  content text not null,
  decisor_count integer not null default 0,
  parent_comment_id uuid references public.comments(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 5. Decisions (Listas pessoais Verde = good / Vermelha = bad)
create table if not exists public.decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id text not null,
  food_name text not null,
  decision text not null check (decision in ('good', 'bad')),
  image_url text,
  nutrition_tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, food_id)
);

-- 6. User Preferences (alergias, intolerâncias e restrições)
create table if not exists public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  preference_key text not null,
  preference_value text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, preference_key)
);

-- 7. AI Analyses (cruzamento comentário x ingredientes via Cloudflare Llama 3.1)
create table if not exists public.ai_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  food_id text not null,
  comment_text text not null,
  scientific_explanation text not null,
  accuracy_percent integer not null check (accuracy_percent between 0 and 100),
  model_used text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS) obrigatório em todas as tabelas
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.foods enable row level security;
alter table public.food_scans enable row level security;
alter table public.comments enable row level security;
alter table public.decisions enable row level security;
alter table public.user_preferences enable row level security;
alter table public.ai_analyses enable row level security;

-- Profiles: usuário lê/atualiza apenas o próprio perfil
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Foods: leitura pública, inserção autenticada
create policy "foods_select_all" on public.foods
  for select using (true);
create policy "foods_insert_auth" on public.foods
  for insert with check (auth.role() = 'authenticated');

-- Food Scans: leitura pública do catálogo de similares, escrita autenticada
create policy "food_scans_select_all" on public.food_scans
  for select using (true);
create policy "food_scans_insert_auth" on public.food_scans
  for insert with check (auth.uid() = user_id or user_id is null);

-- Comments: leitura pública, criação autenticada, atualização de decisor_count
create policy "comments_select_all" on public.comments
  for select using (true);
create policy "comments_insert_auth" on public.comments
  for insert with check (auth.uid() = user_id or auth.role() = 'authenticated');
create policy "comments_update_decisor" on public.comments
  for update using (auth.role() = 'authenticated');

-- Decisions: acesso estrito ao dono (Lista Verde / Vermelha)
create policy "decisions_select_own" on public.decisions
  for select using (auth.uid() = user_id);
create policy "decisions_insert_own" on public.decisions
  for insert with check (auth.uid() = user_id);
create policy "decisions_update_own" on public.decisions
  for update using (auth.uid() = user_id);
create policy "decisions_delete_own" on public.decisions
  for delete using (auth.uid() = user_id);

-- User Preferences: acesso estrito ao dono
create policy "preferences_select_own" on public.user_preferences
  for select using (auth.uid() = user_id);
create policy "preferences_insert_own" on public.user_preferences
  for insert with check (auth.uid() = user_id);
create policy "preferences_update_own" on public.user_preferences
  for update using (auth.uid() = user_id);

-- AI Analyses: leitura pública e inserção autenticada
create policy "ai_analyses_select_all" on public.ai_analyses
  for select using (true);
create policy "ai_analyses_insert_auth" on public.ai_analyses
  for insert with check (auth.uid() = user_id or auth.role() = 'authenticated');

-- ============================================================================
-- Trigger automático para criar perfil no signup
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- Storage Bucket para fotos escaneadas (food-scans)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('food-scans', 'food-scans', true)
on conflict (id) do nothing;

create policy "food_scans_public_read" on storage.objects
  for select using (bucket_id = 'food-scans');

create policy "food_scans_auth_upload" on storage.objects
  for insert with check (bucket_id = 'food-scans' and auth.role() = 'authenticated');

-- ============================================================================
-- Realtime Publication
-- ============================================================================
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.food_scans;
