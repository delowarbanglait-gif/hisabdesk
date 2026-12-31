-- ============================================================================
-- HisabDesk Migration 003: Shop Invoice Settings & Logo Storage
-- Run in Supabase SQL Editor AFTER 001_initial_schema.sql and 002_super_admin_theme_logs.sql
-- Does NOT modify older migrations. Keeps RLS enabled on all tables.
-- No passwords or service_role keys are stored anywhere in this file.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTEND PROFILES WITH SHOP & INVOICE SETTINGS
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists email text not null default '',
  add column if not exists logo_url text not null default '',
  add column if not exists footer_note text not null default '',
  add column if not exists default_paper_size text not null default 'a6';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_default_paper_size_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_default_paper_size_check
      check (default_paper_size in ('a6', 'a4', '80mm'));
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. SHOP LOGOS STORAGE BUCKET (Public read for invoices, owner-only write)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-logos',
  'shop-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "shop_logos_public_read" on storage.objects;
create policy "shop_logos_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'shop-logos');

drop policy if exists "shop_logos_owner_insert" on storage.objects;
create policy "shop_logos_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "shop_logos_owner_update" on storage.objects;
create policy "shop_logos_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "shop_logos_owner_delete" on storage.objects;
create policy "shop_logos_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ----------------------------------------------------------------------------
-- 3. ENSURE DEFAULT APP FONT IS ANEK BANGLA (Non-destructive)
-- ----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.app_settings') is not null then
    alter table public.app_settings
      alter column font_family set default 'Anek Bangla';
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. VERIFY RLS REMAINS ENABLED ON ALL TABLES
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.expenses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

do $$
begin
  if to_regclass('public.app_settings') is not null then
    alter table public.app_settings enable row level security;
  end if;
  if to_regclass('public.activity_logs') is not null then
    alter table public.activity_logs enable row level security;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. REFRESH POSTGREST SCHEMA CACHE
-- ----------------------------------------------------------------------------
notify pgrst, 'reload schema';
