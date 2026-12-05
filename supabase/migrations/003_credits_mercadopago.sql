-- ============================================================================
-- Escanear Alimento - Créditos de IA & Pagamentos PIX Mercado Pago
-- ============================================================================

-- 1. Adiciona coluna de créditos na tabela profiles (50 créditos iniciais = 10 usos de IA)
alter table public.profiles
  add column if not exists credits integer not null default 50;

-- 2. Pacotes de Créditos disponíveis para compra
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
  ('pkg_5', 'Pacote Inicial', '10 análises de alimentos com IA', 5.00, 50, null),
  ('pkg_20', 'Pacote Popular', '50 análises de alimentos com IA', 20.00, 250, '+25% créditos'),
  ('pkg_50', 'Pacote Pro', '150 análises de alimentos com IA', 50.00, 750, '+50% créditos')
on conflict (id) do update
  set name = excluded.name,
      description = excluded.description,
      price = excluded.price,
      credits_amount = excluded.credits_amount,
      bonus_label = excluded.bonus_label;

-- 3. Histórico de transações PIX (Mercado Pago)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  package_id text not null references public.credit_packages(id),
  mercadopago_payment_id text unique,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled', 'expired')),
  amount numeric(10, 2) not null,
  credits integer not null,
  pix_qr_code text,
  pix_qr_code_base64 text,
  pix_ticket_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_transactions_user_created
  on public.transactions(user_id, created_at desc);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.credit_packages enable row level security;
alter table public.transactions enable row level security;

drop policy if exists "credit_packages_select_all" on public.credit_packages;
create policy "credit_packages_select_all" on public.credit_packages
  for select using (active = true);

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own" on public.transactions
  for select using (auth.uid() = user_id);

-- Inserções/atualizações de transações são feitas exclusivamente via Edge Functions (service_role)

-- ============================================================================
-- Funções RPC atômicas (consumo de IA e crédito pós-aprovação Mercado Pago)
-- ============================================================================
create or replace function public.consume_ai_credits(p_cost integer default 5)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_balance integer;
begin
  if v_uid is null then
    raise exception 'Usuário não autenticado';
  end if;

  update public.profiles
     set credits = credits - p_cost,
         updated_at = now()
   where id = v_uid
     and credits >= p_cost
  returning credits into v_balance;

  if not found then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  return v_balance;
end;
$$;

create or replace function public.credit_user_from_transaction(p_payment_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.transactions%rowtype;
  v_new_balance integer;
begin
  -- Bloqueia a linha da transação para garantir idempotência em webhooks concorrentes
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

  update public.transactions
     set status = 'approved',
         updated_at = now()
   where id = v_tx.id;

  update public.profiles
     set credits = credits + v_tx.credits,
         updated_at = now()
   where id = v_tx.user_id
  returning credits into v_new_balance;

  return jsonb_build_object('ok', true, 'already_credited', false, 'credits', coalesce(v_new_balance, 0));
end;
$$;

-- Atualiza trigger de signup para garantir 50 créditos iniciais
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name, credits)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    50
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

-- Realtime para atualizar status do PIX e saldo instantaneamente no app
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.profiles;
