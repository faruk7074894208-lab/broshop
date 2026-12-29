-- BRO SHOP — Supabase PostgreSQL schema (production). Apply with: supabase db push
-- Mirrors the D1 schema used by the Worker preview. Money = numeric(12,2), INR.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text, phone text, avatar_url text, locale text default 'en-IN',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('customer','seller','admin','super_admin')),
  created_by uuid references auth.users(id), created_at timestamptz not null default now(),
  primary key (user_id, role));
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  recipient text, phone text, line1 text, line2 text, city text, state text, postal_code text, country text default 'India',
  is_default boolean default false, created_at timestamptz not null default now());
create table if not exists public.seller_applications (
  id uuid primary key default gen_random_uuid(), applicant_id uuid references auth.users(id) on delete cascade,
  store_name text not null, slug text unique not null, contact text, phone text, email text, gstin text, address text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id), created_at timestamptz not null default now());
create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(), user_id uuid unique references auth.users(id) on delete cascade,
  store_name text not null, slug text unique not null, description text, logo_url text, banner_url text,
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  commission_pct numeric(5,2) not null default 10, created_at timestamptz not null default now());
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(), parent_id uuid references public.categories(id) on delete set null,
  name text not null, slug text unique not null, description text, active boolean default true, sort_order int default 0);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null default 'platform' check (owner_type in ('platform','seller')),
  seller_id uuid references public.sellers(id) on delete set null,
  title text not null, slug text unique not null, description text, category_id uuid references public.categories(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sku text, currency text not null default 'INR', price numeric(12,2) not null check (price >= 0),
  compare_at numeric(12,2) check (compare_at is null or compare_at >= 0), active boolean default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((owner_type='seller' and seller_id is not null) or (owner_type='platform')));
create unique index if not exists products_seller_sku_uidx on public.products(seller_id, sku) where sku is not null;
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  url text not null, storage_provider text default 'github', repo_path text, alt_text text, sort_order int default 0,
  width int, height int, created_by uuid references auth.users(id), created_at timestamptz not null default now());
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  sku text not null, attributes jsonb default '{}', price numeric(12,2) not null check (price>=0),
  compare_at numeric(12,2), active boolean default true, unique(product_id, sku));
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(), product_id uuid references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  available int not null default 0 check (available>=0), reserved int not null default 0 check (reserved>=0),
  updated_at timestamptz not null default now());
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
  guest_id text, created_at timestamptz not null default now());
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(), cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  qty int not null check (qty>0), unique(cart_id, product_id, variant_id));
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade, created_at timestamptz not null default now(),
  unique(user_id, product_id));
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(), code text unique not null,
  offer_type text not null check (offer_type in ('pct','value')), pct numeric(5,2), value numeric(12,2),
  min_spend numeric(12,2) default 0, max_uses int, used int default 0, per_user_limit int default 1,
  active boolean default true, expires_at timestamptz);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  order_number text unique not null,
  status text not null check (status in ('awaiting_payment','paid','cod_placed','shipped','delivered','cancelled','return_requested')),
  currency text not null default 'INR', subtotal numeric(12,2) not null, tax numeric(12,2) not null default 0,
  shipping numeric(12,2) not null default 0, discount numeric(12,2) not null default 0, total numeric(12,2) not null,
  payment_method text check (payment_method in ('online','cod')), address_snapshot jsonb,
  coupon_code text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid references public.sellers(id) on delete set null, product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  title_snapshot text, price_snapshot numeric(12,2) not null, qty int not null check (qty>0),
  tax_snapshot numeric(12,2) default 0, fee_pct numeric(5,2) default 0,
  status text not null default 'placed');
create table if not exists public.seller_fulfillments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid not null references public.sellers(id) on delete cascade,
  status text not null default 'placed', carrier text, tracking text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(order_id, seller_id));
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null, provider_order_id text, provider_payment_id text,
  amount numeric(12,2) not null, currency text not null default 'INR',
  status text not null default 'created', idempotency_key text unique, created_at timestamptz not null default now());
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(), provider_event_id text unique not null, provider text,
  signature_verified boolean default false, amount numeric(12,2), order_ref text,
  payload_redacted jsonb, processed_at timestamptz);
create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(), coupon_id uuid references public.coupons(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade, user_id uuid references auth.users(id) on delete set null,
  amount numeric(12,2));
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(), payment_id uuid references public.payments(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null, order_item_id uuid references public.order_items(id) on delete set null,
  amount numeric(12,2) not null, status text default 'requested', reason text, provider_ref text, created_at timestamptz not null default now());
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete set null,
  product_id uuid not null references public.products(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  rating int not null check (rating between 1 and 5), text text,
  status text not null default 'pending' check (status in ('pending','published','hidden')),
  created_at timestamptz not null default now(), unique(user_id, order_item_id));
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id) on delete set null,
  action text not null, entity_type text, entity_id text, meta jsonb default '{}', request_id text,
  created_at timestamptz not null default now());
create table if not exists public.site_settings (
  key text primary key, value text, updated_at timestamptz not null default now());

create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_seller on public.products(seller_id);
create index if not exists idx_products_status on public.products(status, active);
create index if not exists idx_orders_user on public.orders(user_id, created_at desc);
create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_order_items_seller on public.order_items(seller_id);
create index if not exists idx_audit_created on public.audit_logs(created_at desc);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.addresses enable row level security;
alter table public.seller_applications enable row level security;
alter table public.sellers enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.seller_fulfillments enable row level security;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.refunds enable row level security;
alter table public.reviews enable row level security;
alter table public.audit_logs enable row level security;
alter table public.site_settings enable row level security;

create or replace function public.is_admin(uid uuid) returns boolean language sql stable as $$
  select exists(select 1 from public.user_roles where user_id=uid and role in ('admin','super_admin')) $$;
create or replace function public.my_seller_id(uid uuid) returns uuid language sql stable as $$
  select id from public.sellers where user_id=uid and status='approved' limit 1 $$;

-- profiles / roles / addresses: own row only; roles immutable from browser
drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles for all to authenticated using (auth.uid()=id) with check (auth.uid()=id);
drop policy if exists user_roles_admin_read on public.user_roles;
create policy user_roles_admin_read on public.user_roles for select to authenticated using (public.is_admin(auth.uid()) or auth.uid()=user_id);
drop policy if exists addresses_own on public.addresses;
create policy addresses_own on public.addresses for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- public catalogue: anon+auth can read published/active; sellers manage own; admins all
drop policy if exists catalogue_public_read on public.products;
create policy catalogue_public_read on public.products for select to anon, authenticated
  using (status='published' and active=true);
drop policy if exists products_seller_manage on public.products;
create policy products_seller_manage on public.products for all to authenticated
  using (seller_id = public.my_seller_id(auth.uid()) or public.is_admin(auth.uid()))
  with check (seller_id = public.my_seller_id(auth.uid()) or public.is_admin(auth.uid()));
drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories for select to anon, authenticated using (active=true);
drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write on public.categories for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
drop policy if exists images_public_read on public.product_images;
create policy images_public_read on public.product_images for select to anon, authenticated using (true);
drop policy if exists images_write on public.product_images;
create policy images_write on public.product_images for all to authenticated
  using (public.is_admin(auth.uid()) or exists(select 1 from public.products p where p.id=product_id and p.seller_id=public.my_seller_id(auth.uid())))
  with check (public.is_admin(auth.uid()) or exists(select 1 from public.products p where p.id=product_id and p.seller_id=public.my_seller_id(auth.uid())));
drop policy if exists variants_public_read on public.product_variants;
create policy variants_public_read on public.product_variants for select to anon, authenticated using (active=true);
drop policy if exists variants_seller_write on public.product_variants;
create policy variants_seller_write on public.product_variants for all to authenticated
  using (public.is_admin(auth.uid()) or exists(select 1 from public.products p where p.id=product_id and p.seller_id=public.my_seller_id(auth.uid())))
  with check (public.is_admin(auth.uid()) or exists(select 1 from public.products p where p.id=product_id and p.seller_id=public.my_seller_id(auth.uid())));

-- sellers: public approved profiles readable; owner/admin manage
drop policy if exists sellers_public_read on public.sellers;
create policy sellers_public_read on public.sellers for select to anon, authenticated using (status='approved');
drop policy if exists sellers_own_or_admin on public.sellers;
create policy sellers_own_or_admin on public.sellers for all to authenticated
  using (user_id=auth.uid() or public.is_admin(auth.uid())) with check (user_id=auth.uid() or public.is_admin(auth.uid()));
drop policy if exists applications_own_insert on public.seller_applications;
create policy applications_own_insert on public.seller_applications for insert to authenticated with check (applicant_id=auth.uid());
drop policy if exists applications_admin_all on public.seller_applications;
create policy applications_admin_all on public.seller_applications for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
drop policy if exists applications_own_read on public.seller_applications;
create policy applications_own_read on public.seller_applications for select to authenticated using (applicant_id=auth.uid());

-- carts/wishlists: own only
drop policy if exists carts_own on public.carts;
create policy carts_own on public.carts for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists cart_items_own on public.cart_items;
create policy cart_items_own on public.cart_items for all to authenticated
  using (exists(select 1 from public.carts c where c.id=cart_id and c.user_id=auth.uid()))
  with check (exists(select 1 from public.carts c where c.id=cart_id and c.user_id=auth.uid()));
drop policy if exists wishlists_own on public.wishlists;
create policy wishlists_own on public.wishlists for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);

-- orders: customer reads own; seller reads own items via join policy; NO direct writes to totals from browser (service role only)
drop policy if exists orders_customer_read on public.orders;
create policy orders_customer_read on public.orders for select to authenticated using (auth.uid()=user_id or public.is_admin(auth.uid()));
drop policy if exists order_items_read on public.order_items;
create policy order_items_read on public.order_items for select to authenticated
  using (exists(select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid())
      or seller_id = public.my_seller_id(auth.uid()) or public.is_admin(auth.uid()));
drop policy if exists fulfillments_seller on public.seller_fulfillments;
create policy fulfillments_seller on public.seller_fulfillments for select to authenticated
  using (seller_id = public.my_seller_id(auth.uid()) or public.is_admin(auth.uid()));
drop policy if exists fulfillments_seller_update on public.seller_fulfillments;
create policy fulfillments_seller_update on public.seller_fulfillments for update to authenticated
  using (seller_id = public.my_seller_id(auth.uid()) or public.is_admin(auth.uid()))
  with check (seller_id = public.my_seller_id(auth.uid()) or public.is_admin(auth.uid()));

-- payments/refunds/events/coupons: admin or service-role only (no browser access)
drop policy if exists payments_admin_read on public.payments;
create policy payments_admin_read on public.payments for select to authenticated using (public.is_admin(auth.uid()));
drop policy if exists payment_events_admin_read on public.payment_events;
create policy payment_events_admin_read on public.payment_events for select to authenticated using (public.is_admin(auth.uid()));
drop policy if exists refunds_admin on public.refunds;
create policy refunds_admin on public.refunds for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
drop policy if exists coupons_admin_all on public.coupons;
create policy coupons_admin_all on public.coupons for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
drop policy if exists inventory_seller_read on public.inventory;
create policy inventory_seller_read on public.inventory for select to authenticated
  using (public.is_admin(auth.uid()) or exists(select 1 from public.products p where p.id=product_id and p.seller_id=public.my_seller_id(auth.uid())));

-- reviews: published readable by all; insert only with own delivered purchase (enforced again server-side)
drop policy if exists reviews_published_read on public.reviews;
create policy reviews_published_read on public.reviews for select to anon, authenticated using (status='published');
drop policy if exists reviews_own_insert on public.reviews;
create policy reviews_own_insert on public.reviews for insert to authenticated
  with check (auth.uid()=user_id and exists(select 1 from public.order_items oi join public.orders o on o.id=oi.order_id
    where oi.product_id=reviews.product_id and o.user_id=auth.uid() and o.status in ('delivered','paid','shipped')));
drop policy if exists audit_admin_read on public.audit_logs;
create policy audit_admin_read on public.audit_logs for select to authenticated using (public.is_admin(auth.uid()));
drop policy if exists settings_read on public.site_settings;
create policy settings_read on public.site_settings for select to anon, authenticated using (true);
drop policy if exists settings_admin_write on public.site_settings;
create policy settings_admin_write on public.site_settings for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
