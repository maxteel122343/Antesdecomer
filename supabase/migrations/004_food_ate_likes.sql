-- Records the foods each authenticated user has tried.
create table if not exists public.food_ate_likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, food_id)
);

create index if not exists food_ate_likes_food_id_idx
  on public.food_ate_likes (food_id);

alter table public.food_ate_likes enable row level security;

drop policy if exists food_ate_likes_insert_own on public.food_ate_likes;
create policy food_ate_likes_insert_own on public.food_ate_likes
  for insert with check (auth.uid() = user_id);

drop policy if exists food_ate_likes_delete_own on public.food_ate_likes;
create policy food_ate_likes_delete_own on public.food_ate_likes
  for delete using (auth.uid() = user_id);

create or replace function public.get_food_ate_like_stats(food_ids text[])
returns table(food_id text, ate_count bigint, has_eaten boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select requested.food_id,
         count(like_row.user_id)::bigint as ate_count,
         coalesce(bool_or(like_row.user_id = auth.uid()), false) as has_eaten
  from unnest(food_ids) as requested(food_id)
  left join public.food_ate_likes as like_row
    on like_row.food_id = requested.food_id
  group by requested.food_id;
$$;

revoke all on function public.get_food_ate_like_stats(text[]) from public;
revoke select on public.food_ate_likes from public, anon, authenticated;
grant insert, delete on public.food_ate_likes to authenticated;
grant execute on function public.get_food_ate_like_stats(text[]) to anon, authenticated;
