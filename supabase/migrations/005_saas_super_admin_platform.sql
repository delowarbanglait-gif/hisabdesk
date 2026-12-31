-- ============================================================================
-- HisabDesk Migration 005: Complete A-Z SaaS Super Admin Control Panel
-- Builds non-destructively on migrations 001-004. Keeps RLS ON everywhere.
-- No passwords or service_role keys are stored in this file.
-- Run in Supabase SQL Editor. Idempotent & safe to re-run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTEND PROFILES WITH TENANT ACCOUNT STATUS
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists account_status text not null default 'active',
  add column if not exists status_reason text not null default '',
  add column if not exists suspended_at timestamptz,
  add column if not exists blocked_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_account_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_account_status_check
      check (account_status in ('active', 'suspended', 'blocked'));
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. ADMIN ROLES & GRANULAR PERMISSIONS (RBAC)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  email text not null unique,
  display_name text not null default '',
  role text not null default 'admin'
    check (role in ('super_admin', 'admin', 'billing_admin', 'support_admin')),
  permissions jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.handle_updated_at();

-- Seed primary Super Admin from existing auth.users row (no duplicate created)
insert into public.admin_users (user_id, email, display_name, role, permissions, is_active)
select
  u.id,
  lower(u.email),
  'Primary Super Admin',
  'super_admin',
  '["overview","businesses","owners","subscriptions","plans","payments","invoices","revenue","pos_overview","admin_users","logs","settings"]'::jsonb,
  true
from auth.users u
where lower(u.email) = 'banglait.web@gmail.com'
on conflict (email) do update set
  user_id = excluded.user_id,
  role = 'super_admin',
  is_active = true,
  permissions = '["overview","businesses","owners","subscriptions","plans","payments","invoices","revenue","pos_overview","admin_users","logs","settings"]'::jsonb;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and (
      lower(coalesce(auth.jwt() ->> 'email', '')) = 'banglait.web@gmail.com'
      or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'super_admin'
      or exists (
        select 1 from public.admin_users a
        where a.is_active = true
          and a.role = 'super_admin'
          and (a.user_id = auth.uid() or lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      )
    );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_super_admin()
    or exists (
      select 1 from public.admin_users a
      where a.is_active = true
        and (a.user_id = auth.uid() or lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
    );
$$;

create or replace function public.has_admin_permission(p_perm text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_super_admin()
    or exists (
      select 1 from public.admin_users a
      where a.is_active = true
        and (a.user_id = auth.uid() or lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
        and a.permissions ? p_perm
    );
$$;

grant execute on function public.is_super_admin() to authenticated, anon;
grant execute on function public.is_platform_admin() to authenticated, anon;
grant execute on function public.has_admin_permission(text) to authenticated, anon;

alter table public.admin_users enable row level security;

drop policy if exists "admin_users_read" on public.admin_users;
create policy "admin_users_read"
  on public.admin_users for select
  to authenticated
  using (public.has_admin_permission('admin_users') or user_id = auth.uid() or lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "admin_users_write_super" on public.admin_users;
create policy "admin_users_write_super"
  on public.admin_users for all
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 3. SUBSCRIPTION PLANS (Free, Basic, Standard, Professional, Enterprise)
-- ----------------------------------------------------------------------------
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  price_monthly numeric(12, 2) not null default 0 check (price_monthly >= 0),
  price_yearly numeric(12, 2) not null default 0 check (price_yearly >= 0),
  price_custom numeric(12, 2) check (price_custom is null or price_custom >= 0),
  currency text not null default 'BDT',
  trial_days integer not null default 0 check (trial_days >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  limits jsonb not null default '{
    "max_products": 50,
    "max_monthly_sales": 200,
    "max_users": 1,
    "whatsapp_invoice": true,
    "reports_export": false,
    "custom_branding": false,
    "priority_support": false
  }'::jsonb,
  features jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_subscription_plans_updated_at on public.subscription_plans;
create trigger trg_subscription_plans_updated_at
  before update on public.subscription_plans
  for each row execute function public.handle_updated_at();

insert into public.subscription_plans (
  slug, name, description, price_monthly, price_yearly, price_custom, currency, trial_days, sort_order, limits, features
) values
  (
    'free', 'Free', 'Essential POS for getting started',
    0, 0, null, 'BDT', 0, 1,
    '{"max_products":25,"max_monthly_sales":100,"max_users":1,"whatsapp_invoice":true,"reports_export":false,"custom_branding":false,"priority_support":false}'::jsonb,
    '["Up to 25 products","100 sales/month","A6/80mm invoices","WhatsApp sharing"]'::jsonb
  ),
  (
    'basic', 'Basic', 'Ideal for small retail shops',
    490, 4900, null, 'BDT', 14, 2,
    '{"max_products":200,"max_monthly_sales":1000,"max_users":2,"whatsapp_invoice":true,"reports_export":true,"custom_branding":false,"priority_support":false}'::jsonb,
    '["Up to 200 products","1,000 sales/month","CSV report export","14-day free trial"]'::jsonb
  ),
  (
    'standard', 'Standard', 'Growing shops & online sellers',
    990, 9900, null, 'BDT', 14, 3,
    '{"max_products":1000,"max_monthly_sales":5000,"max_users":5,"whatsapp_invoice":true,"reports_export":true,"custom_branding":true,"priority_support":false}'::jsonb,
    '["Up to 1,000 products","5,000 sales/month","Custom shop logo & footer","Order management"]'::jsonb
  ),
  (
    'professional', 'Professional', 'High-volume multi-staff businesses',
    1990, 19900, null, 'BDT', 14, 4,
    '{"max_products":5000,"max_monthly_sales":25000,"max_users":15,"whatsapp_invoice":true,"reports_export":true,"custom_branding":true,"priority_support":true}'::jsonb,
    '["Up to 5,000 products","25,000 sales/month","Priority WhatsApp support","Full analytics & exports"]'::jsonb
  ),
  (
    'enterprise', 'Enterprise', 'Custom scale & dedicated onboarding',
    4990, 49900, 0, 'BDT', 30, 5,
    '{"max_products":-1,"max_monthly_sales":-1,"max_users":-1,"whatsapp_invoice":true,"reports_export":true,"custom_branding":true,"priority_support":true}'::jsonb,
    '["Unlimited products & sales","Unlimited staff","Custom SLA & pricing","Dedicated account manager"]'::jsonb
  )
on conflict (slug) do nothing;

alter table public.subscription_plans enable row level security;

drop policy if exists "subscription_plans_public_read" on public.subscription_plans;
create policy "subscription_plans_public_read"
  on public.subscription_plans for select
  to anon, authenticated
  using (true);

drop policy if exists "subscription_plans_admin_write" on public.subscription_plans;
create policy "subscription_plans_admin_write"
  on public.subscription_plans for all
  to authenticated
  using (public.has_admin_permission('plans'))
  with check (public.has_admin_permission('plans'));

-- ----------------------------------------------------------------------------
-- 4. TENANT SUBSCRIPTIONS
-- ----------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid references public.subscription_plans (id) on delete set null,
  billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'yearly', 'custom')),
  status text not null default 'trialing'
    check (status in ('trialing', 'active', 'past_due', 'suspended', 'cancelled', 'expired')),
  price_amount numeric(12, 2) not null default 0 check (price_amount >= 0),
  currency text not null default 'BDT',
  trial_ends_at timestamptz,
  current_period_start timestamptz not null default timezone('utc', now()),
  current_period_end timestamptz not null default (timezone('utc', now()) + interval '30 days'),
  auto_renew boolean not null default true,
  cancel_at_period_end boolean not null default false,
  cancelled_at timestamptz,
  renewal_notice_sent_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_subscriptions_tenant on public.subscriptions (tenant_id);
create index if not exists idx_subscriptions_status on public.subscriptions (status, current_period_end);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.handle_updated_at();

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions_select_own_or_admin" on public.subscriptions;
create policy "subscriptions_select_own_or_admin"
  on public.subscriptions for select
  to authenticated
  using (tenant_id = auth.uid() or public.has_admin_permission('subscriptions') or public.has_admin_permission('businesses') or public.has_admin_permission('overview'));

drop policy if exists "subscriptions_admin_write" on public.subscriptions;
create policy "subscriptions_admin_write"
  on public.subscriptions for all
  to authenticated
  using (public.has_admin_permission('subscriptions'))
  with check (public.has_admin_permission('subscriptions'));

-- ----------------------------------------------------------------------------
-- 5. PLATFORM BILLING INVOICES
-- ----------------------------------------------------------------------------
create table if not exists public.platform_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  tenant_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  plan_name text not null default '',
  billing_period_start date,
  billing_period_end date,
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  tax numeric(12, 2) not null default 0 check (tax >= 0),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  due_amount numeric(12, 2) not null default 0 check (due_amount >= 0),
  currency text not null default 'BDT',
  status text not null default 'unpaid'
    check (status in ('paid', 'unpaid', 'pending', 'failed', 'refunded', 'void')),
  due_date date not null default (current_date + 7),
  issued_at timestamptz not null default timezone('utc', now()),
  paid_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_platform_invoices_tenant on public.platform_invoices (tenant_id, issued_at desc);
create index if not exists idx_platform_invoices_status on public.platform_invoices (status);

drop trigger if exists trg_platform_invoices_updated_at on public.platform_invoices;
create trigger trg_platform_invoices_updated_at
  before update on public.platform_invoices
  for each row execute function public.handle_updated_at();

alter table public.platform_invoices enable row level security;

drop policy if exists "platform_invoices_select_own_or_admin" on public.platform_invoices;
create policy "platform_invoices_select_own_or_admin"
  on public.platform_invoices for select
  to authenticated
  using (tenant_id = auth.uid() or public.has_admin_permission('invoices') or public.has_admin_permission('revenue') or public.has_admin_permission('overview'));

drop policy if exists "platform_invoices_admin_write" on public.platform_invoices;
create policy "platform_invoices_admin_write"
  on public.platform_invoices for all
  to authenticated
  using (public.has_admin_permission('invoices'))
  with check (public.has_admin_permission('invoices'));

-- ----------------------------------------------------------------------------
-- 6. PLATFORM PAYMENTS & REFUNDS
-- ----------------------------------------------------------------------------
create table if not exists public.platform_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references public.platform_invoices (id) on delete set null,
  tenant_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'BDT',
  method text not null default 'manual'
    check (method in ('cash', 'bkash', 'nagad', 'rocket', 'bank', 'card', 'manual')),
  reference_no text not null default '',
  status text not null default 'pending'
    check (status in ('paid', 'pending', 'failed', 'refunded')),
  verified_by uuid references auth.users (id) on delete set null,
  verified_at timestamptz,
  refund_reason text not null default '',
  refunded_at timestamptz,
  notes text not null default '',
  paid_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_platform_payments_tenant on public.platform_payments (tenant_id, paid_at desc);
create index if not exists idx_platform_payments_invoice on public.platform_payments (invoice_id);
create index if not exists idx_platform_payments_status on public.platform_payments (status);

drop trigger if exists trg_platform_payments_updated_at on public.platform_payments;
create trigger trg_platform_payments_updated_at
  before update on public.platform_payments
  for each row execute function public.handle_updated_at();

alter table public.platform_payments enable row level security;

drop policy if exists "platform_payments_select_own_or_admin" on public.platform_payments;
create policy "platform_payments_select_own_or_admin"
  on public.platform_payments for select
  to authenticated
  using (tenant_id = auth.uid() or public.has_admin_permission('payments') or public.has_admin_permission('revenue') or public.has_admin_permission('overview'));

drop policy if exists "platform_payments_admin_write" on public.platform_payments;
create policy "platform_payments_admin_write"
  on public.platform_payments for all
  to authenticated
  using (public.has_admin_permission('payments'))
  with check (public.has_admin_permission('payments'));

-- ----------------------------------------------------------------------------
-- 7. PLATFORM SETTINGS (Branding, Currency, Payment Methods, Templates, Maintenance)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  platform_name text not null default 'HisabDesk',
  platform_tagline text not null default 'SaaS Billing & POS Platform',
  platform_logo_url text not null default '',
  default_currency text not null default 'BDT',
  support_email text not null default 'banglait.web@gmail.com',
  support_phone text not null default '',
  payment_methods jsonb not null default '[
    {"code":"bkash","label":"bKash","enabled":true,"instructions":""},
    {"code":"nagad","label":"Nagad","enabled":true,"instructions":""},
    {"code":"rocket","label":"Rocket","enabled":false,"instructions":""},
    {"code":"bank","label":"Bank Transfer","enabled":true,"instructions":""},
    {"code":"card","label":"Card","enabled":false,"instructions":""},
    {"code":"cash","label":"Cash / Manual","enabled":true,"instructions":""}
  ]'::jsonb,
  notification_templates jsonb not null default '{
    "renewal_reminder": "Hello {{business_name}}, your {{plan_name}} plan renews on {{expiry_date}}. Amount: {{amount}}.",
    "expiry_notice": "Hello {{business_name}}, your {{plan_name}} subscription expired on {{expiry_date}}. Please renew to continue uninterrupted access.",
    "payment_receipt": "Payment received for {{invoice_no}}. Amount: {{amount}}. Thank you for choosing {{platform_name}}."
  }'::jsonb,
  email_settings jsonb not null default '{
    "sender_name": "HisabDesk",
    "sender_email": "noreply@hisabdesk.local",
    "smtp_host": "",
    "smtp_port": 587,
    "enabled": false
  }'::jsonb,
  allow_new_signups boolean not null default true,
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'We are performing scheduled maintenance. Please check back shortly.',
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

alter table public.platform_settings enable row level security;

drop policy if exists "platform_settings_public_read" on public.platform_settings;
create policy "platform_settings_public_read"
  on public.platform_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "platform_settings_admin_write" on public.platform_settings;
create policy "platform_settings_admin_write"
  on public.platform_settings for all
  to authenticated
  using (public.has_admin_permission('settings'))
  with check (public.has_admin_permission('settings'));

-- ----------------------------------------------------------------------------
-- 8. ATTACH IMMUTABLE AUDIT LOG TRIGGERS TO NEW SAAS TABLES (If trigger exists)
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_proc where proname = 'log_activity_trigger') then
    foreach tbl in array array[
      'admin_users',
      'subscription_plans',
      'subscriptions',
      'platform_invoices',
      'platform_payments',
      'platform_settings'
    ] loop
      execute format('drop trigger if exists trg_audit_%s on public.%I', tbl, tbl);
      execute format(
        'create trigger trg_audit_%s after insert or update or delete on public.%I for each row execute function public.log_activity_trigger()',
        tbl, tbl
      );
    end loop;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. BACKEND-ENFORCED SAAS ADMIN RPCs
-- ----------------------------------------------------------------------------
create or replace function public.saas_list_businesses()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not (public.has_admin_permission('businesses') or public.has_admin_permission('overview') or public.has_admin_permission('pos_overview') or public.has_admin_permission('subscriptions')) then
    raise exception 'Forbidden: Admin access required';
  end if;

  select coalesce(jsonb_agg(row_to_json(t) order by t.signup_date desc), '[]'::jsonb)
  into v_result
  from (
    select
      u.id,
      coalesce(u.email, '') as email,
      u.created_at as signup_date,
      u.last_sign_in_at as last_login,
      coalesce(p.business_name, 'HisabDesk Store') as business_name,
      coalesce(p.owner_name, '') as owner_name,
      coalesce(p.phone, '') as phone,
      coalesce(p.address, '') as address,
      coalesce(p.account_status, 'active') as account_status,
      coalesce(p.status_reason, '') as status_reason,
      p.suspended_at,
      p.blocked_at,
      (select count(*) from public.products pr where pr.user_id = u.id) as products_count,
      (select count(*) from public.sales s where s.user_id = u.id) as sales_count,
      (select count(*) from public.expenses e where e.user_id = u.id) as expenses_count,
      (select count(*) from public.orders o where o.user_id = u.id) as orders_count,
      (select coalesce(sum(s.total_amount), 0) from public.sales s where s.user_id = u.id) as total_pos_sales,
      (
        select jsonb_build_object(
          'id', sub.id,
          'plan_id', sub.plan_id,
          'plan_name', coalesce(pl.name, 'Free'),
          'plan_slug', coalesce(pl.slug, 'free'),
          'billing_cycle', sub.billing_cycle,
          'status', sub.status,
          'price_amount', sub.price_amount,
          'current_period_end', sub.current_period_end,
          'trial_ends_at', sub.trial_ends_at
        )
        from public.subscriptions sub
        left join public.subscription_plans pl on pl.id = sub.plan_id
        where sub.tenant_id = u.id
        order by sub.created_at desc
        limit 1
      ) as subscription
    from auth.users u
    left join public.profiles p on p.id = u.id
  ) t;

  return v_result;
end;
$$;

create or replace function public.saas_update_business_status(
  p_tenant_id uuid,
  p_status text,
  p_reason text default ''
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_admin_permission('businesses') then
    raise exception 'Forbidden: businesses permission required';
  end if;
  if p_status not in ('active', 'suspended', 'blocked') then
    raise exception 'Invalid account status';
  end if;

  update public.profiles
  set
    account_status = p_status,
    status_reason = coalesce(p_reason, ''),
    suspended_at = case when p_status = 'suspended' then timezone('utc', now()) else null end,
    blocked_at = case when p_status = 'blocked' then timezone('utc', now()) else null end
  where id = p_tenant_id;

  return found;
end;
$$;

create or replace function public.saas_delete_business(p_tenant_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Forbidden: Only Primary Super Admin can permanently delete a business';
  end if;

  -- Protect Primary Super Admin account
  if exists (
    select 1 from auth.users where id = p_tenant_id and lower(email) = 'banglait.web@gmail.com'
  ) then
    raise exception 'Cannot delete the Primary Super Admin account';
  end if;

  delete from public.sale_items where user_id = p_tenant_id;
  delete from public.order_items where user_id = p_tenant_id;
  delete from public.sales where user_id = p_tenant_id;
  delete from public.orders where user_id = p_tenant_id;
  delete from public.expenses where user_id = p_tenant_id;
  delete from public.products where user_id = p_tenant_id;
  delete from public.platform_payments where tenant_id = p_tenant_id;
  delete from public.platform_invoices where tenant_id = p_tenant_id;
  delete from public.subscriptions where tenant_id = p_tenant_id;
  delete from public.profiles where id = p_tenant_id;

  return true;
end;
$$;

create or replace function public.saas_get_tenant_pos_overview(
  p_tenant_id uuid,
  p_from date default null,
  p_to date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total_sales numeric := 0;
  v_total_cost numeric := 0;
  v_gross_profit numeric := 0;
  v_total_purchases numeric := 0;
  v_total_expenses numeric := 0;
  v_products_count integer := 0;
  v_low_stock_count integer := 0;
  v_stock_value numeric := 0;
  v_customers_count integer := 0;
  v_invoices jsonb := '[]'::jsonb;
  v_products jsonb := '[]'::jsonb;
  v_expenses jsonb := '[]'::jsonb;
  v_orders_count integer := 0;
begin
  if not public.has_admin_permission('pos_overview') then
    raise exception 'Forbidden: pos_overview permission required';
  end if;

  -- Audit Super Admin tenant inspection
  if to_regclass('public.activity_logs') is not null then
    insert into public.activity_logs (user_id, actor_email, action, table_name, record_id, new_values)
    values (
      auth.uid(),
      lower(coalesce(auth.jwt() ->> 'email', '')),
      'login',
      'saas.pos_inspection',
      p_tenant_id::text,
      jsonb_build_object('event', 'admin_pos_overview', 'tenant_id', p_tenant_id, 'from', p_from, 'to', p_to)
    );
  end if;

  select
    coalesce(sum(s.total_amount), 0),
    coalesce(sum(s.cost_total), 0),
    coalesce(sum(s.profit_total), 0)
  into v_total_sales, v_total_cost, v_gross_profit
  from public.sales s
  where s.user_id = p_tenant_id
    and (p_from is null or s.sale_date >= p_from)
    and (p_to is null or s.sale_date <= p_to);

  select
    coalesce(sum(case when e.category = 'purchase' then e.amount else 0 end), 0),
    coalesce(sum(e.amount), 0)
  into v_total_purchases, v_total_expenses
  from public.expenses e
  where e.user_id = p_tenant_id
    and (p_from is null or e.expense_date >= p_from)
    and (p_to is null or e.expense_date <= p_to);

  select
    count(*)::integer,
    count(*) filter (where pr.stock_qty <= pr.low_stock_threshold)::integer,
    coalesce(sum(pr.stock_qty * pr.cost_price), 0)
  into v_products_count, v_low_stock_count, v_stock_value
  from public.products pr
  where pr.user_id = p_tenant_id;

  select count(*)::integer
  into v_customers_count
  from (
    select lower(trim(coalesce(nullif(customer_phone, ''), customer_name))) as cust_key
    from public.sales where user_id = p_tenant_id
    union
    select lower(trim(coalesce(nullif(customer_phone, ''), customer_name))) as cust_key
    from public.orders where user_id = p_tenant_id
  ) c;

  select count(*)::integer into v_orders_count
  from public.orders o
  where o.user_id = p_tenant_id
    and (p_from is null or o.order_date >= p_from)
    and (p_to is null or o.order_date <= p_to);

  select coalesce(jsonb_agg(to_jsonb(s) order by s.sale_date desc, s.created_at desc), '[]'::jsonb)
  into v_invoices
  from (
    select id, invoice_no, customer_name, customer_phone, total_amount, paid_amount, due_amount, profit_total, payment_status, payment_method, sale_date
    from public.sales
    where user_id = p_tenant_id
      and (p_from is null or sale_date >= p_from)
      and (p_to is null or sale_date <= p_to)
    order by sale_date desc, created_at desc
    limit 50
  ) s;

  select coalesce(jsonb_agg(to_jsonb(pr) order by pr.stock_qty asc), '[]'::jsonb)
  into v_products
  from (
    select id, name, sku, category, unit, cost_price, selling_price, stock_qty, low_stock_threshold
    from public.products
    where user_id = p_tenant_id
    order by stock_qty asc
    limit 50
  ) pr;

  select coalesce(jsonb_agg(to_jsonb(e) order by e.expense_date desc), '[]'::jsonb)
  into v_expenses
  from (
    select id, title, category, amount, payment_method, expense_date
    from public.expenses
    where user_id = p_tenant_id
      and (p_from is null or expense_date >= p_from)
      and (p_to is null or expense_date <= p_to)
    order by expense_date desc
    limit 50
  ) e;

  return jsonb_build_object(
    'total_sales', v_total_sales,
    'total_cost', v_total_cost,
    'gross_profit', v_gross_profit,
    'net_profit', v_gross_profit - (v_total_expenses - v_total_purchases),
    'total_purchases', v_total_purchases,
    'total_expenses', v_total_expenses,
    'products_count', v_products_count,
    'low_stock_count', v_low_stock_count,
    'stock_value', v_stock_value,
    'customers_count', v_customers_count,
    'suppliers_count', 0,
    'orders_count', v_orders_count,
    'invoices', v_invoices,
    'products', v_products,
    'expenses', v_expenses
  );
end;
$$;

grant execute on function public.saas_list_businesses() to authenticated;
grant execute on function public.saas_update_business_status(uuid, text, text) to authenticated;
grant execute on function public.saas_delete_business(uuid) to authenticated;
grant execute on function public.saas_get_tenant_pos_overview(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';
