alter table public.food_scans
  add column if not exists user_title text,
  add column if not exists user_description text;

drop policy if exists "food_scans_delete_own_objects" on storage.objects;
create policy "food_scans_delete_own_objects" on storage.objects
  for delete
  using (bucket_id = 'food-scans' and owner = auth.uid());

create or replace function public.delete_food_scan_post(p_post_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_post public.food_scans%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado';
  end if;

  select *
    into v_post
    from public.food_scans
   where id = p_post_id
   for update;

  if not found then
    raise exception 'Post não encontrado';
  end if;

  if v_post.user_id is distinct from auth.uid() then
    raise exception 'Você não pode excluir este post';
  end if;

  delete from public.food_ate_likes where food_id = v_post.food_id;
  delete from public.post_likes where post_id = v_post.food_id;
  delete from public.comments where food_id = v_post.food_id;
  delete from public.food_scans where id = p_post_id;

  return jsonb_build_object(
    'image_url', v_post.image_url,
    'food_id', v_post.food_id
  );
end;
$$;

revoke all on function public.delete_food_scan_post(uuid) from public, anon;
grant execute on function public.delete_food_scan_post(uuid) to authenticated;
