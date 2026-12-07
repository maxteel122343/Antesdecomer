alter table public.food_scans
  add column if not exists protein_g numeric,
  add column if not exists carbohydrates_g numeric,
  add column if not exists fat_g numeric,
  add column if not exists fitness_nutrition_estimated boolean not null default false;

create or replace function public.save_food_scan_fitness_nutrition(
  p_post_id uuid,
  p_calories_kcal numeric,
  p_protein_g numeric,
  p_carbohydrates_g numeric,
  p_fat_g numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Autenticação obrigatória.';
  end if;

  if p_calories_kcal is null or p_calories_kcal < 0 or p_calories_kcal > 1000
    or p_protein_g is null or p_protein_g < 0 or p_protein_g > 100
    or p_carbohydrates_g is null or p_carbohydrates_g < 0 or p_carbohydrates_g > 100
    or p_fat_g is null or p_fat_g < 0 or p_fat_g > 100 then
    raise exception 'Valores nutricionais inválidos.';
  end if;

  update public.food_scans
  set calories_kcal = round(p_calories_kcal)::integer,
      protein_g = p_protein_g,
      carbohydrates_g = p_carbohydrates_g,
      fat_g = p_fat_g,
      fitness_nutrition_estimated = true
  where id = p_post_id
    and user_id = auth.uid();

  if not found then
    raise exception 'Post não encontrado ou não pertence ao usuário.';
  end if;
end;
$$;

revoke all on function public.save_food_scan_fitness_nutrition(uuid, numeric, numeric, numeric, numeric) from public, anon;
grant execute on function public.save_food_scan_fitness_nutrition(uuid, numeric, numeric, numeric, numeric) to authenticated;
