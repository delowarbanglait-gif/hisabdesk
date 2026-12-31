-- ============================================================================
-- HisabDesk Phase 1 Migration: Super Admin, Activity Logs, Theme & Fonts
-- Run in Supabase SQL Editor AFTER 001_initial_schema.sql
-- No passwords or service_role keys are stored anywhere in this file.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SERVER-SIDE SUPER ADMIN CHECK (Only banglait.web@gmail.com)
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
    and lower(coalesce(auth.jwt() ->> 'email', '')) = 'banglait.web@gmail.com';
$$;

grant execute on function public.is_super_admin() to authenticated, anon;

-- ----------------------------------------------------------------------------
-- 2. GLOBAL APP SETTINGS (Theme color & Fonts managed by Super Admin)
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

-- Storage bucket for custom .woff2 fonts (public read, Super Admin write)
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

-- ----------------------------------------------------------------------------
-- 3. IMMUTABLE ACTIVITY LOGS + DATABASE TRIGGERS
-- ----------------------------------------------------------------------------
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

-- Only Super Admin can read activity logs.
-- Intentionally NO insert/update/delete policies: users cannot alter or delete logs.
drop policy if exists "activity_logs_admin_select" on public.activity_logs;
create policy "activity_logs_admin_select"
  on public.activity_logs for select
  to authenticated
  using (public.is_super_admin());

-- Trigger function capturing create / update / delete with old & new JSON values
create or replace function public.log_activity_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
  v_record_id text := '';
  v_old jsonb := null;
  v_new jsonb := null;
  v_actor_id uuid := auth.uid();
  v_actor_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if tg_op = 'INSERT' then
    v_action := 'create';
    v_new := to_jsonb(new);
    v_record_id := coalesce(v_new ->> 'id', '');
  elsif tg_op = 'UPDATE' then
    v_action := 'update';
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_record_id := coalesce(v_new ->> 'id', v_old ->> 'id', '');
  elsif tg_op = 'DELETE' then
    v_action := 'delete';
    v_old := to_jsonb(old);
    v_record_id := coalesce(v_old ->> 'id', '');
  end if;

  if v_actor_id is null then
    if v_new ? 'user_id' and nullif(v_new ->> 'user_id', '') is not null then
      v_actor_id := (v_new ->> 'user_id')::uuid;
    elsif v_old ? 'user_id' and nullif(v_old ->> 'user_id', '') is not null then
      v_actor_id := (v_old ->> 'user_id')::uuid;
    end if;
  end if;

  insert into public.activity_logs (
    user_id,
    actor_email,
    action,
    table_name,
    record_id,
    old_values,
    new_values
  ) values (
    v_actor_id,
    v_actor_email,
    v_action,
    tg_table_name,
    v_record_id,
    v_old,
    v_new
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles',
    'products',
    'sales',
    'sale_items',
    'expenses',
    'orders',
    'order_items',
    'app_settings'
  ] loop
    execute format('drop trigger if exists trg_audit_%s on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_audit_%s after insert or update or delete on public.%I for each row execute function public.log_activity_trigger()',
      tbl,
      tbl
    );
  end loop;
end;
$$;

-- Safe RPC for recording login events (users still cannot tamper with logs directly)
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
    user_id,
    actor_email,
    action,
    table_name,
    record_id,
    old_values,
    new_values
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

-- ----------------------------------------------------------------------------
-- 4. SUPER ADMIN READ-ONLY SELECT POLICIES (Insert/Update/Delete remain owner-only)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- 5. SUPER ADMIN READ-ONLY RPCs (No service_role key required in browser)
-- ----------------------------------------------------------------------------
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
