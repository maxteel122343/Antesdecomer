alter table public.profiles
  add column if not exists credits integer not null default 150;

alter table public.profiles
  alter column credits set default 150;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_credits_nonnegative'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_credits_nonnegative check (credits >= 0);
  end if;
end;
$$;

create or replace function public.consume_ai_credits(p_cost integer default 5)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_balance integer;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;
  if p_cost is distinct from 5 then
    raise exception 'Custo de análise inválido';
  end if;

  update public.profiles
     set credits = credits - 5,
         updated_at = now()
   where id = v_uid
     and credits >= 5
  returning credits into v_balance;

  if not found then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  return v_balance;
end;
$$;

revoke all on function public.consume_ai_credits(integer) from public, anon;
grant execute on function public.consume_ai_credits(integer) to authenticated;
