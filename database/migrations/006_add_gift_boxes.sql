-- ============================================================
-- AJVAS CHOCOLATES
-- Gift Boxes Inventory, Product Associations & Order Selection
-- ============================================================
--
-- Migration: 006_add_gift_boxes.sql
-- Date: 2026-12-22
--
-- Purpose:
--   1. Creates public.gift_boxes to store admin-managed chocolate/gift box
--      images, labels, and stock availability (is_in_stock).
--   2. Creates public.product_gift_boxes junction table to map which boxes
--      are offered for each product.
--   3. Adds a PostgreSQL trigger so that marking any gift box as Out of Stock
--      (is_in_stock = false) automatically removes it from all products in
--      public.product_gift_boxes.
--   4. Adds gift_box_id, gift_box_name, and gift_box_image_url snapshot
--      columns to public.order_items so the customer's chosen box is recorded
--      permanently on each order.
--   5. Configures Row Level Security (RLS) policies allowing public read
--      for storefront display and full admin management via public.is_admin().
--
-- Compatibility & Safety:
--   - Fully additive and idempotent (safe to re-run).
--   - Does NOT drop or alter existing columns or tables destructively.
-- ============================================================

-- 1. Gift Boxes Inventory Table
create table if not exists public.gift_boxes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_url text not null,
  image_public_id text,
  is_in_stock boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Non-empty name constraint
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'gift_boxes_name_not_empty'
  ) then
    alter table public.gift_boxes
      add constraint gift_boxes_name_not_empty
        check (length(trim(name)) > 0);
  end if;
end
$$;

-- Non-empty image_url constraint
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'gift_boxes_image_url_not_empty'
  ) then
    alter table public.gift_boxes
      add constraint gift_boxes_image_url_not_empty
        check (length(trim(image_url)) > 0);
  end if;
end
$$;

-- Index for querying in-stock boxes ordered for display
create index if not exists gift_boxes_stock_sort_idx
  on public.gift_boxes (is_in_stock, sort_order asc, created_at desc);

-- Enable RLS
alter table public.gift_boxes enable row level security;

-- RLS: Public read access (storefront fetches active/in-stock boxes)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'gift_boxes' and policyname = 'Allow public read access for gift boxes'
  ) then
    create policy "Allow public read access for gift boxes"
      on public.gift_boxes
      for select
      using (true);
  end if;
end
$$;

-- RLS: Admin full access
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'gift_boxes' and policyname = 'Allow admins full access to gift boxes'
  ) then
    create policy "Allow admins full access to gift boxes"
      on public.gift_boxes
      for all
      using (public.is_admin())
      with check (public.is_admin());
  end if;
end
$$;

-- 2. Product <-> Gift Boxes Many-to-Many Junction Table
create table if not exists public.product_gift_boxes (
  product_id uuid not null references public.products(id) on delete cascade,
  gift_box_id uuid not null references public.gift_boxes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (product_id, gift_box_id)
);

create index if not exists product_gift_boxes_product_idx
  on public.product_gift_boxes (product_id);

create index if not exists product_gift_boxes_box_idx
  on public.product_gift_boxes (gift_box_id);

-- Enable RLS
alter table public.product_gift_boxes enable row level security;

-- RLS: Public read access
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'product_gift_boxes' and policyname = 'Allow public read access for product gift boxes'
  ) then
    create policy "Allow public read access for product gift boxes"
      on public.product_gift_boxes
      for select
      using (true);
  end if;
end
$$;

-- RLS: Admin full access
do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'product_gift_boxes' and policyname = 'Allow admins full access to product gift boxes'
  ) then
    create policy "Allow admins full access to product gift boxes"
      on public.product_gift_boxes
      for all
      using (public.is_admin())
      with check (public.is_admin());
  end if;
end
$$;

-- 3. Trigger: Automatically remove out-of-stock gift boxes from ALL products
create or replace function public.remove_out_of_stock_gift_box_from_products()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_in_stock = false then
    delete from public.product_gift_boxes
    where gift_box_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_gift_box_out_of_stock_cleanup on public.gift_boxes;

create trigger trg_gift_box_out_of_stock_cleanup
  after update of is_in_stock on public.gift_boxes
  for each row
  when (new.is_in_stock = false)
  execute function public.remove_out_of_stock_gift_box_from_products();

-- 4. Order Items Columns: Store customer's selected gift box snapshot
alter table public.order_items
  add column if not exists gift_box_id uuid references public.gift_boxes(id) on delete set null;

alter table public.order_items
  add column if not exists gift_box_name text;

alter table public.order_items
  add column if not exists gift_box_image_url text;

comment on table public.gift_boxes is
  'Store-owned inventory of chocolate/gift box designs available for products.';

comment on table public.product_gift_boxes is
  'Maps which in-stock gift boxes are selectable for each product. Rows are automatically purged if a box is marked out of stock.';

comment on column public.order_items.gift_box_id is
  'Reference to the gift box chosen by the customer for this item (nullable if none selected or box deleted).';

comment on column public.order_items.gift_box_name is
  'Snapshot of the chosen gift box name at time of purchase.';

comment on column public.order_items.gift_box_image_url is
  'Snapshot of the chosen gift box image URL at time of purchase.';
