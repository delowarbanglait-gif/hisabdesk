-- ============================================================================
-- HisabDesk Migration 004: Assign Super Admin Role to Existing User
-- Target account: banglait.web@gmail.com (NO duplicate user created)
-- Run in Supabase SQL Editor. Idempotent & safe to re-run.
-- Never contains passwords or service_role keys.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. VERIFY & ASSIGN SUPER ADMIN ROLE ON EXISTING auth.users ROW
--    Uses server-only raw_app_meta_data (users CANNOT edit app_metadata).
-- ----------------------------------------------------------------------------
do $$
declare
  v_user_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = 'banglait.web@gmail.com'
  limit 1;

  if v_user_id is null then
    raise exception 'User banglait.web@gmail.com was not found in auth.users. No duplicate user was created.';
  end if;

  -- Assign role = super_admin strictly on the existing account
  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
    || jsonb_build_object('role', 'super_admin')
  where id = v_user_id;

  -- Remove super_admin role from any other account (safety guarantee)
  update auth.users
  set raw_app_meta_data = raw_app_meta_data - 'role'
  where id <> v_user_id
    and coalesce(raw_app_meta_data ->> 'role', '') = 'super_admin';

  -- Ensure a matching public.profiles row exists without overwriting shop info
  insert into public.profiles (id, business_name, owner_name, phone)
  values (v_user_id, 'HisabDesk Store', 'Super Admin', '')
  on conflict (id) do nothing;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. UPDATE public.is_super_admin() TO CHECK EMAIL OR SERVER-ONLY app_metadata.role
-- ----------------------------------------------------------------------------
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
    );
$$;

grant execute on function public.is_super_admin() to authenticated, anon;

-- ----------------------------------------------------------------------------
-- 3. ENSURE ALL SUPER ADMIN TABLES, POLICIES, & RPCs EXIST (From 002)
--    If 002_super_admin_theme_logs.sql was not run yet, this guarantees
--    /super-admin works completely without errors.
-- ----------------------------------------------------------------------------
create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  theme_color text not null default '#0f6a4f'
    check (theme_color ~ '^#[0-9a-fA-F]{6}$'),
  font_family text not null default 'Anek Bangla',
  font_url text not null default '',
  available_fonts jsonb not null default '[]'::jsonb,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.app_settings (id, theme_color, font_family, font_url, available_fonts)
values (1, '#0f6a4f', 'Anek Bangla', '', '[]'::jsonb)
on conflict (id) do nothing;

alter table public.app_settings enable row level security;

drop policy if exists "app_settings_public_read" on public.app_settings;
create policy "app_settings_public_read"
  on public.app_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "app_settings_admin_insert" on public.app_settings;
create policy "app_settings_admin_insert"
  on public.app_settings for insert
  to authenticated
  with check (public.is_super_admin());

drop policy if exists "app_settings_admin_update" on public.app_settings;
create policy "app_settings_admin_update"
  on public.app_settings for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "app_settings_admin_delete" on public.app_settings;
create policy "app_settings_admin_delete"
  on public.app_settings for delete
  to authenticated
  using (public.is_super_admin());

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  actor_email text not null default '',
  action text not null check (action in ('login', 'create', 'update', 'delete')),
  table_name text not null,
  record_id text not null default '',
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_logs_created_at
  on public.activity_logs (created_at desc);
create index if not exists idx_activity_logs_user_id
  on public.activity_logs (user_id, created_at desc);
create index if not exists idx_activity_logs_action
  on public.activity_logs (action, table_name);

alter table public.activity_logs enable row level security;

drop policy if exists "activity_logs_admin_select" on public.activity_logs;
create policy "activity_logs_admin_select"
  on public.activity_logs for select
  to authenticated
  using (public.is_super_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'app-fonts',
  'app-fonts',
  true,
  5242880,
  array['font/woff2', 'application/font-woff2', 'application/octet-stream']
)
on conflict (id) do nothing;

drop policy if exists "app_fonts_public_read" on storage.objects;
create policy "app_fonts_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'app-fonts');

drop policy if exists "app_fonts_admin_insert" on storage.objects;
create policy "app_fonts_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'app-fonts' and public.is_super_admin());

drop policy if exists "app_fonts_admin_update" on storage.objects;
create policy "app_fonts_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'app-fonts' and public.is_super_admin())
  with check (bucket_id = 'app-fonts' and public.is_super_admin());

drop policy if exists "app_fonts_admin_delete" on storage.objects;
create policy "app_fonts_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'app-fonts' and public.is_super_admin());

-- Read-only SELECT policies for Super Admin (writes remain owner-only)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id or public.is_super_admin());

do $$
declare
  tbl text;
begin
  foreach tbl in array array['products', 'sales', 'sale_items', 'expenses', 'orders', 'order_items'] loop
    execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_select_own" on public.%I for select using (auth.uid() = user_id or public.is_super_admin())',
      tbl,
      tbl
    );
  end loop;
end;
$$;

-- Super Admin login logging & read-only RPCs
create or replace function public.log_auth_login()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  insert into public.activity_logs (
    user_id, actor_email, action, table_name, record_id, old_values, new_values
  ) values (
    auth.uid(),
    lower(coalesce(auth.jwt() ->> 'email', '')),
    'login',
    'auth.sessions',
    auth.uid()::text,
    null,
    jsonb_build_object('event', 'sign_in', 'at', timezone('utc', now()))
  );
end;
$$;

grant execute on function public.log_auth_login() to authenticated;

create or replace function public.admin_list_users()
returns table (
  id uuid,
  email text,
  signup_date timestamptz,
  last_login timestamptz,
  business_name text,
  owner_name text,
  phone text,
  address text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Forbidden: Super Admin access required';
  end if;

  return query
  select
    u.id,
    coalesce(u.email, '')::text as email,
    u.created_at as signup_date,
    u.last_sign_in_at as last_login,
    coalesce(p.business_name, 'HisabDesk Store')::text as business_name,
    coalesce(p.owner_name, '')::text as owner_name,
    coalesce(p.phone, '')::text as phone,
    coalesce(p.address, '')::text as address
  from auth.users u
  left join public.profiles p on p.id = u.id
  order by u.created_at desc;
end;
$$;

grant execute on function public.admin_list_users() to authenticated;

create or replace function public.admin_get_user_records(
  p_user_id uuid,
  p_from date default null,
  p_to date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_products jsonb;
  v_sales jsonb;
  v_expenses jsonb;
  v_orders jsonb;
begin
  if not public.is_super_admin() then
    raise exception 'Forbidden: Super Admin access required';
  end if;

  select coalesce(jsonb_agg(to_jsonb(pr) order by pr.created_at desc), '[]'::jsonb)
  into v_products
  from public.products pr
  where pr.user_id = p_user_id
    and (p_from is null or pr.created_at::date >= p_from)
    and (p_to is null or pr.created_at::date <= p_to);

  select coalesce(
    jsonb_agg(
      to_jsonb(s) || jsonb_build_object(
        'items',
        coalesce((
          select jsonb_agg(to_jsonb(si))
          from public.sale_items si
          where si.sale_id = s.id
        ), '[]'::jsonb)
      )
      order by s.sale_date desc, s.created_at desc
    ),
    '[]'::jsonb
  )
  into v_sales
  from public.sales s
  where s.user_id = p_user_id
    and (p_from is null or s.sale_date >= p_from)
    and (p_to is null or s.sale_date <= p_to);

  select coalesce(jsonb_agg(to_jsonb(e) order by e.expense_date desc, e.created_at desc), '[]'::jsonb)
  into v_expenses
  from public.expenses e
  where e.user_id = p_user_id
    and (p_from is null or e.expense_date >= p_from)
    and (p_to is null or e.expense_date <= p_to);

  select coalesce(
    jsonb_agg(
      to_jsonb(o) || jsonb_build_object(
        'items',
        coalesce((
          select jsonb_agg(to_jsonb(oi))
          from public.order_items oi
          where oi.order_id = o.id
        ), '[]'::jsonb)
      )
      order by o.order_date desc, o.created_at desc
    ),
    '[]'::jsonb
  )
  into v_orders
  from public.orders o
  where o.user_id = p_user_id
    and (p_from is null or o.order_date >= p_from)
    and (p_to is null or o.order_date <= p_to);

  return jsonb_build_object(
    'products', v_products,
    'sales', v_sales,
    'expenses', v_expenses,
    'orders', v_orders
  );
end;
$$;

grant execute on function public.admin_get_user_records(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';

-- ----------------------------------------------------------------------------
-- 4. VERIFICATION OUTPUT (Shows the existing user & assigned role)
-- ----------------------------------------------------------------------------
select
  id,
  email,
  raw_app_meta_data,
  email_confirmed_at,
  last_sign_in_at
from auth.users
where lower(email) = 'banglait.web@gmail.com';
