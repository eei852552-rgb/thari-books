
alter table public.marketplace_sellers
  add column if not exists brand_tagline text,
  add column if not exists brand_color text not null default '#D6A84F';

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.marketplace_sellers'::regclass and conname='marketplace_sellers_brand_tagline_length_check') then
    alter table public.marketplace_sellers add constraint marketplace_sellers_brand_tagline_length_check check (brand_tagline is null or char_length(brand_tagline) <= 100);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.marketplace_sellers'::regclass and conname='marketplace_sellers_brand_color_check') then
    alter table public.marketplace_sellers add constraint marketplace_sellers_brand_color_check check (brand_color ~ '^#[0-9A-Fa-f]{6}$');
  end if;
end $$;

create table if not exists public.marketplace_seller_staff (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.marketplace_sellers(id) on delete cascade,
  telegram_user_id bigint not null check (telegram_user_id > 0),
  telegram_username text,
  display_name text,
  role text not null default 'order_manager' check (role = 'order_manager'),
  status text not null default 'active' check (status in ('active','revoked')),
  invited_by bigint not null check (invited_by > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (seller_id, telegram_user_id)
);

create index if not exists idx_marketplace_seller_staff_active_user on public.marketplace_seller_staff (telegram_user_id) where status='active';
create index if not exists idx_marketplace_seller_staff_seller_active on public.marketplace_seller_staff (seller_id, created_at desc) where status='active';

alter table public.marketplace_seller_staff enable row level security;
revoke all on table public.marketplace_seller_staff from anon, authenticated;
grant select, insert, update, delete on table public.marketplace_seller_staff to service_role;

alter table public.marketplace_order_events drop constraint if exists marketplace_order_events_actor_type_check;
alter table public.marketplace_order_events add constraint marketplace_order_events_actor_type_check
  check (actor_type = any (array['buyer'::text,'seller'::text,'staff'::text,'admin'::text,'system'::text]));

create or replace function public.thari_manage_seller_staff(
  p_owner_telegram_user_id bigint,
  p_staff_telegram_user_id bigint,
  p_action text,
  p_staff_username text default null,
  p_staff_display_name text default null
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_seller public.marketplace_sellers%rowtype;
  v_staff public.marketplace_seller_staff%rowtype;
  v_active_count integer;
begin
  if p_owner_telegram_user_id is null or p_owner_telegram_user_id <= 0
     or p_staff_telegram_user_id is null or p_staff_telegram_user_id <= 0
     or p_staff_telegram_user_id = p_owner_telegram_user_id then
    raise exception 'INVALID_STAFF_ID';
  end if;
  if p_action not in ('add','revoke') then raise exception 'INVALID_STAFF_ACTION'; end if;
  select * into v_seller from public.marketplace_sellers
  where telegram_user_id=p_owner_telegram_user_id and status='approved' and rights_confirmed is true for update;
  if not found then raise exception 'SELLER_NOT_APPROVED'; end if;

  if p_action='add' then
    if v_seller.plan_code <> 'business' or v_seller.subscription_status <> 'active'
       or v_seller.subscription_expires_at is null or v_seller.subscription_expires_at <= now() then
      raise exception 'BUSINESS_PLAN_REQUIRED';
    end if;
    select count(*) into v_active_count from public.marketplace_seller_staff
    where seller_id=v_seller.id and status='active';
    if v_active_count >= 3 then raise exception 'STAFF_LIMIT_REACHED'; end if;

    insert into public.marketplace_seller_staff(
      seller_id,telegram_user_id,telegram_username,display_name,role,status,invited_by,updated_at
    ) values (
      v_seller.id,p_staff_telegram_user_id,
      nullif(left(trim(coalesce(p_staff_username,'')),64),''),
      nullif(left(trim(coalesce(p_staff_display_name,'')),120),''),
      'order_manager','active',p_owner_telegram_user_id,now()
    )
    on conflict (seller_id,telegram_user_id) do update
      set telegram_username=excluded.telegram_username,display_name=excluded.display_name,
          role='order_manager',status='active',invited_by=excluded.invited_by,updated_at=now()
      where public.marketplace_seller_staff.status='revoked'
    returning * into v_staff;
    if not found then raise exception 'STAFF_ALREADY_ACTIVE'; end if;
    return jsonb_build_object('ok',true,'action','added','staff_id',v_staff.id,
      'telegram_user_id',v_staff.telegram_user_id,'role',v_staff.role,'active_staff_count',v_active_count+1);
  end if;

  update public.marketplace_seller_staff set status='revoked',updated_at=now()
  where seller_id=v_seller.id and telegram_user_id=p_staff_telegram_user_id and status='active'
  returning * into v_staff;
  if not found then raise exception 'STAFF_NOT_FOUND'; end if;
  return jsonb_build_object('ok',true,'action','revoked','telegram_user_id',v_staff.telegram_user_id);
end;
$function$;

revoke all on function public.thari_manage_seller_staff(bigint,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.thari_manage_seller_staff(bigint,bigint,text,text,text) to service_role;
