
alter table public.marketplace_products
  add column if not exists featured_priority smallint,
  add column if not exists featured_until timestamptz,
  add column if not exists featured_at timestamptz,
  add column if not exists featured_by text;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.marketplace_products'::regclass and conname='marketplace_products_featured_priority_check') then
    alter table public.marketplace_products add constraint marketplace_products_featured_priority_check check (featured_priority is null or featured_priority in (1,2));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.marketplace_products'::regclass and conname='marketplace_products_featured_consistency_check') then
    alter table public.marketplace_products add constraint marketplace_products_featured_consistency_check check (
      (featured_priority is null and featured_until is null and featured_at is null and featured_by is null)
      or (featured_priority is not null and featured_until is not null and featured_at is not null and featured_by is not null)
    );
  end if;
end $$;

create index if not exists idx_marketplace_products_featured_active
  on public.marketplace_products(featured_priority asc,featured_until desc,created_at desc)
  where status='approved' and featured_priority is not null;

create table if not exists public.marketplace_featured_requests (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id) on delete cascade,
  product_id uuid not null references public.marketplace_products(id) on delete cascade,
  plan_code text not null check (plan_code in ('premium','business')),
  priority smallint not null check (priority in (1,2)),
  reason text not null check (char_length(trim(reason)) between 5 and 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired')),
  requested_by bigint not null check (requested_by > 0),
  reviewed_by bigint,
  admin_note text,
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  active_from timestamptz,
  active_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status='pending' and reviewed_at is null and active_from is null and active_until is null)
    or (status='approved' and reviewed_at is not null and active_from is not null and active_until is not null and active_until > active_from)
    or (status in ('rejected','expired'))
  )
);

create unique index if not exists idx_marketplace_featured_one_pending_per_product
  on public.marketplace_featured_requests(product_id) where status='pending';
create index if not exists idx_marketplace_featured_requests_pending
  on public.marketplace_featured_requests(priority asc,requested_at asc) where status='pending';

alter table public.marketplace_featured_requests enable row level security;
revoke all on table public.marketplace_featured_requests from anon,authenticated;
grant select,insert,update,delete on table public.marketplace_featured_requests to service_role;
