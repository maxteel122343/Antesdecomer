-- Enables safe profile-avatar uploads and updates on the author's own posts.
alter table public.food_scans
  add column if not exists author_avatar_url text;

drop policy if exists "food_scans_update_own_profile" on public.food_scans;
create policy "food_scans_update_own_profile" on public.food_scans
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke update on public.food_scans from authenticated;
grant update (author_avatar_url, author_name, author_handle, likes_count, comments_count)
  on public.food_scans to authenticated;

create or replace function public.guard_food_scan_author_profile_update()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is distinct from old.user_id
    and (
      new.author_avatar_url is distinct from old.author_avatar_url
      or new.author_name is distinct from old.author_name
      or new.author_handle is distinct from old.author_handle
    ) then
    raise exception 'Only the post owner can update author profile details.';
  end if;
  return new;
end;
$$;

drop trigger if exists food_scans_guard_author_profile_update on public.food_scans;
create trigger food_scans_guard_author_profile_update
  before update on public.food_scans
  for each row execute function public.guard_food_scan_author_profile_update();

insert into storage.buckets (id, name, public)
values ('profile-avatars', 'profile-avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "profile_avatars_public_read" on storage.objects;
create policy "profile_avatars_public_read" on storage.objects
  for select using (bucket_id = 'profile-avatars');

drop policy if exists "profile_avatars_insert_own" on storage.objects;
create policy "profile_avatars_insert_own" on storage.objects
  for insert
  with check (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
