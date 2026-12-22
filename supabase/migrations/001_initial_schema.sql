-- ============================================================================
-- HisabDesk (হিসাবডেস্ক) - Complete Initial Supabase Schema
-- Run this migration in Supabase SQL Editor or via `supabase db push`
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: updated_at trigger
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  business_name text not null default 'HisabDesk Store',
  owner_name text not null default '',
  phone text not null default '',
  address text not null default '',
  currency text not null default 'BDT',
  language text not null default 'en' check (language in ('en', 'bn')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Auto-create profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, business_name, owner_name, phone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'business_name'), ''), 'HisabDesk Store'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'owner_name'), ''), split_part(new.email, '@', 1)),
    coalesce(trim(new.raw_user_meta_data ->> 'phone'), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. PRODUCTS
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  sku text not null default '',
  category text not null default 'General',
  unit text not null default 'pcs',
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  selling_price numeric(12, 2) not null default 0 check (selling_price >= 0),
  stock_qty numeric(12, 2) not null default 0 check (stock_qty >= 0),
  low_stock_threshold numeric(12, 2) not null default 5 check (low_stock_threshold >= 0),
  description text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_products_user_id on public.products (user_id);
create index if not exists idx_products_category on public.products (user_id, category);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 3. SALES & SALE ITEMS
-- ----------------------------------------------------------------------------
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  invoice_no text not null,
  customer_name text not null default 'Walk-in Customer',
  customer_phone text not null default '',
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  delivery_charge numeric(12, 2) not null default 0 check (delivery_charge >= 0),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  cost_total numeric(12, 2) not null default 0 check (cost_total >= 0),
  profit_total numeric(12, 2) not null default 0,
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  due_amount numeric(12, 2) not null default 0 check (due_amount >= 0),
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'bkash', 'nagad', 'rocket', 'bank', 'card')),
  payment_status text not null default 'paid'
    check (payment_status in ('paid', 'partial', 'unpaid')),
  notes text not null default '',
  sale_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, invoice_no)
);

create index if not exists idx_sales_user_date on public.sales (user_id, sale_date desc);
create index if not exists idx_sales_payment_status on public.sales (user_id, payment_status);

drop trigger if exists trg_sales_updated_at on public.sales;
create trigger trg_sales_updated_at
  before update on public.sales
  for each row execute function public.handle_updated_at();

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sale_id uuid not null references public.sales (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity numeric(12, 2) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  line_profit numeric(12, 2) not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_sale_items_sale_id on public.sale_items (sale_id);
create index if not exists idx_sale_items_user_id on public.sale_items (user_id);

-- ----------------------------------------------------------------------------
-- 4. EXPENSES
-- ----------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  category text not null default 'other'
    check (category in ('rent', 'salary', 'utilities', 'purchase', 'transport', 'marketing', 'packaging', 'other')),
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'bkash', 'nagad', 'rocket', 'bank', 'card')),
  expense_date date not null default current_date,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_expenses_user_date on public.expenses (user_id, expense_date desc);
create index if not exists idx_expenses_category on public.expenses (user_id, category);

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 5. ORDERS & ORDER ITEMS
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  order_no text not null,
  customer_name text not null check (char_length(trim(customer_name)) > 0),
  customer_phone text not null default '',
  delivery_address text not null default '',
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  delivery_charge numeric(12, 2) not null default 0 check (delivery_charge >= 0),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  advance_paid numeric(12, 2) not null default 0 check (advance_paid >= 0),
  due_amount numeric(12, 2) not null default 0 check (due_amount >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'bkash', 'nagad', 'rocket', 'bank', 'card')),
  notes text not null default '',
  converted_sale_id uuid references public.sales (id) on delete set null,
  order_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, order_no)
);

create index if not exists idx_orders_user_date on public.orders (user_id, order_date desc);
create index if not exists idx_orders_status on public.orders (user_id, status);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.handle_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  quantity numeric(12, 2) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_user_id on public.order_items (user_id);

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.expenses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Generic user-owned policies
do $$
declare
  tbl text;
begin
  foreach tbl in array array['products', 'sales', 'sale_items', 'expenses', 'orders', 'order_items'] loop
    execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_select_own" on public.%I for select using (auth.uid() = user_id)', tbl, tbl);

    execute format('drop policy if exists "%s_insert_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_insert_own" on public.%I for insert with check (auth.uid() = user_id)', tbl, tbl);

    execute format('drop policy if exists "%s_update_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_update_own" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl, tbl);

    execute format('drop policy if exists "%s_delete_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_delete_own" on public.%I for delete using (auth.uid() = user_id)', tbl, tbl);
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- ATOMIC RPC FUNCTIONS (Safe stock deduction & restoration)
-- ----------------------------------------------------------------------------
create or replace function public.adjust_product_stock(
  p_product_id uuid,
  p_delta numeric
)
returns numeric
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_new_stock numeric;
begin
  update public.products
  set stock_qty = greatest(0, stock_qty + p_delta)
  where id = p_product_id and user_id = auth.uid()
  returning stock_qty into v_new_stock;

  return coalesce(v_new_stock, 0);
end;
$$;

create or replace function public.create_sale_atomic(
  p_invoice_no text,
  p_customer_name text,
  p_customer_phone text,
  p_discount numeric,
  p_delivery_charge numeric,
  p_paid_amount numeric,
  p_payment_method text,
  p_notes text,
  p_sale_date date,
  p_items jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_subtotal numeric := 0;
  v_cost_total numeric := 0;
  v_total numeric := 0;
  v_profit numeric := 0;
  v_paid numeric := 0;
  v_due numeric := 0;
  v_status text := 'paid';
  v_item jsonb;
  v_qty numeric;
  v_price numeric;
  v_cost numeric;
  v_line_total numeric;
  v_line_profit numeric;
  v_product_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if jsonb_array_length(p_items) = 0 then
    raise exception 'Sale must contain at least one item';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::numeric;
    v_price := (v_item ->> 'unit_price')::numeric;
    v_cost := coalesce((v_item ->> 'cost_price')::numeric, 0);
    v_subtotal := v_subtotal + (v_qty * v_price);
    v_cost_total := v_cost_total + (v_qty * v_cost);
  end loop;

  v_total := greatest(0, v_subtotal - coalesce(p_discount, 0) + coalesce(p_delivery_charge, 0));
  v_profit := (v_subtotal - coalesce(p_discount, 0)) - v_cost_total;
  v_paid := least(v_total, greatest(0, coalesce(p_paid_amount, v_total)));
  v_due := greatest(0, v_total - v_paid);

  if v_due <= 0 then
    v_status := 'paid';
  elsif v_paid > 0 then
    v_status := 'partial';
  else
    v_status := 'unpaid';
  end if;

  insert into public.sales (
    user_id, invoice_no, customer_name, customer_phone,
    subtotal, discount, delivery_charge, total_amount,
    cost_total, profit_total, paid_amount, due_amount,
    payment_method, payment_status, notes, sale_date
  ) values (
    auth.uid(),
    p_invoice_no,
    coalesce(nullif(trim(p_customer_name), ''), 'Walk-in Customer'),
    coalesce(trim(p_customer_phone), ''),
    v_subtotal,
    coalesce(p_discount, 0),
    coalesce(p_delivery_charge, 0),
    v_total,
    v_cost_total,
    v_profit,
    v_paid,
    v_due,
    coalesce(p_payment_method, 'cash'),
    v_status,
    coalesce(p_notes, ''),
    coalesce(p_sale_date, current_date)
  ) returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::numeric;
    v_price := (v_item ->> 'unit_price')::numeric;
    v_cost := coalesce((v_item ->> 'cost_price')::numeric, 0);
    v_line_total := v_qty * v_price;
    v_line_profit := (v_price - v_cost) * v_qty;
    v_product_id := nullif(v_item ->> 'product_id', '')::uuid;

    insert into public.sale_items (
      user_id, sale_id, product_id, product_name,
      quantity, unit_price, cost_price, line_total, line_profit
    ) values (
      auth.uid(), v_sale_id, v_product_id, v_item ->> 'product_name',
      v_qty, v_price, v_cost, v_line_total, v_line_profit
    );

    if v_product_id is not null then
      update public.products
      set stock_qty = greatest(0, stock_qty - v_qty)
      where id = v_product_id and user_id = auth.uid();
    end if;
  end loop;

  return v_sale_id;
end;
$$;

create or replace function public.delete_sale_atomic(
  p_sale_id uuid
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item record;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  for v_item in
    select product_id, quantity from public.sale_items
    where sale_id = p_sale_id and user_id = auth.uid() and product_id is not null
  loop
    update public.products
    set stock_qty = stock_qty + v_item.quantity
    where id = v_item.product_id and user_id = auth.uid();
  end loop;

  delete from public.sales where id = p_sale_id and user_id = auth.uid();
  return found;
end;
$$;

grant execute on function public.adjust_product_stock(uuid, numeric) to authenticated;
grant execute on function public.create_sale_atomic(text, text, text, numeric, numeric, numeric, text, text, date, jsonb) to authenticated;
grant execute on function public.delete_sale_atomic(uuid) to authenticated;
