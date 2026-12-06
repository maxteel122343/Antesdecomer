-- Hardens and extends the existing Android credits schema for Web PIX payments.

alter table public.profiles
  add column if not exists credits integer not null default 50;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_credits_nonnegative'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_credits_nonnegative check (credits >= 0);
  end if;
end;
$$;

create table if not exists public.credit_packages (
  id text primary key,
  name text not null,
  description text not null,
  price numeric(10, 2) not null check (price > 0),
  credits_amount integer not null check (credits_amount > 0),
  bonus_label text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.credit_packages (id, name, description, price, credits_amount, bonus_label)
values
  ('pkg_5', 'Pacote Inicial', '10 análises com IA', 5.00, 50, null),
  ('pkg_20', 'Pacote Popular', '50 análises com IA', 20.00, 250, '+25% créditos'),
  ('pkg_50', 'Pacote Pro', '150 análises com IA', 50.00, 750, '+50% créditos')
on conflict (id) do update
set name = excluded.name,
    description = excluded.description,
    price = excluded.price,
    credits_amount = excluded.credits_amount,
    bonus_label = excluded.bonus_label;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  package_id text not null references public.credit_packages(id),
  mercadopago_payment_id text unique,
  external_reference text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled', 'expired')),
  amount numeric(10, 2) not null check (amount > 0),
  currency_id text not null default 'BRL',
  credits integer not null check (credits > 0),
  pix_qr_code text,
  pix_qr_code_base64 text,
  pix_ticket_url text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions
  add column if not exists external_reference text,
  add column if not exists currency_id text not null default 'BRL',
  add column if not exists expires_at timestamptz;

alter table public.transactions
  drop constraint if exists transactions_status_check;
alter table public.transactions
  add constraint transactions_status_check
  check (status in ('pending', 'in_process', 'approved', 'rejected', 'cancelled', 'expired'));

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'transactions_currency_id_check'
      and conrelid = 'public.transactions'::regclass
  ) then
    alter table public.transactions
      add constraint transactions_currency_id_check check (currency_id = 'BRL');
  end if;
end;
$$;

create index if not exists idx_transactions_user_created
  on public.transactions(user_id, created_at desc);
create unique index if not exists idx_transactions_external_reference
  on public.transactions(external_reference)
  where external_reference is not null;

alter table public.credit_packages enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "credit_packages_select_active" on public.credit_packages;
drop policy if exists "credit_packages_select_all" on public.credit_packages;
create policy "credit_packages_select_active" on public.credit_packages
  for select using (active = true);

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own" on public.transactions
  for select using (auth.uid() = user_id);

revoke all on public.credit_packages from anon, authenticated;
grant select on public.credit_packages to anon, authenticated;
revoke all on public.transactions from anon, authenticated;
grant select on public.transactions to authenticated;

-- A user may update their profile, but only server-side RPCs may change credits.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, display_name, avatar_url, points) on public.profiles to authenticated;
grant update (id, display_name, avatar_url, points, updated_at) on public.profiles to authenticated;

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

create or replace function public.credit_user_from_transaction(p_payment_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tx public.transactions%rowtype;
  v_new_balance integer;
begin
  select * into v_tx
    from public.transactions
   where mercadopago_payment_id = p_payment_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'transaction_not_found');
  end if;

  if v_tx.status = 'approved' then
    select credits into v_new_balance from public.profiles where id = v_tx.user_id;
    return jsonb_build_object('ok', true, 'already_credited', true, 'credits', coalesce(v_new_balance, 0));
  end if;

  if v_tx.status not in ('pending', 'in_process') then
    return jsonb_build_object('ok', false, 'reason', 'transaction_not_payable');
  end if;

  update public.profiles
     set credits = credits + v_tx.credits,
         updated_at = now()
   where id = v_tx.user_id
  returning credits into v_new_balance;

  if not found then
    raise exception 'Perfil do usuário não encontrado para a transação';
  end if;

  update public.transactions
     set status = 'approved',
         updated_at = now()
   where id = v_tx.id;

  return jsonb_build_object('ok', true, 'already_credited', false, 'credits', v_new_balance);
end;
$$;

revoke all on function public.credit_user_from_transaction(text) from public, anon, authenticated;
grant execute on function public.credit_user_from_transaction(text) to service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, display_name, credits)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1)),
    50
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'transactions'
  ) then
    execute 'alter publication supabase_realtime add table public.transactions';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    execute 'alter publication supabase_realtime add table public.profiles';
  end if;
end;
$$;
