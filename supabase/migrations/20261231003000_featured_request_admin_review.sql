
create or replace function public.thari_review_marketplace_featured_request(
  p_admin_telegram_user_id bigint,
  p_request_id uuid,
  p_action text,
  p_days integer default 7,
  p_admin_note text default null
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_request public.marketplace_featured_requests%rowtype;
  v_product public.marketplace_products%rowtype;
  v_active_until timestamptz;
begin
  if not exists (select 1 from public.thari_admins where telegram_user_id=p_admin_telegram_user_id and enabled is true) then
    raise exception 'NOT_ADMIN';
  end if;
  if p_action not in ('approve','reject') then raise exception 'INVALID_FEATURED_ACTION'; end if;
  select * into v_request from public.marketplace_featured_requests where id=p_request_id for update;
  if not found then raise exception 'FEATURED_REQUEST_NOT_FOUND'; end if;
  if v_request.status <> 'pending' then raise exception 'FEATURED_REQUEST_NOT_PENDING'; end if;
  select * into v_product from public.marketplace_products where id=v_request.product_id for update;
  if not found or v_product.status <> 'approved' then raise exception 'FEATURED_PRODUCT_NOT_APPROVED'; end if;

  if p_action='approve' then
    if p_days is null or p_days < 1 or p_days > 30 then raise exception 'FEATURED_DURATION_INVALID'; end if;
    v_active_until:=now()+make_interval(days=>p_days);
    update public.marketplace_products set featured_priority=v_request.priority,featured_until=v_active_until,
      featured_at=now(),featured_by='admin:'||p_admin_telegram_user_id::text,updated_at=now()
    where id=v_product.id;
    update public.marketplace_featured_requests set status='approved',reviewed_by=p_admin_telegram_user_id,
      admin_note=nullif(left(trim(coalesce(p_admin_note,'')),500),''),reviewed_at=now(),
      active_from=now(),active_until=v_active_until,updated_at=now()
    where id=v_request.id;
    return jsonb_build_object('id',v_request.id,'action','approved','product_id',v_product.id,
      'product_title',v_product.title,'priority',v_request.priority,'active_until',v_active_until);
  end if;

  update public.marketplace_featured_requests set status='rejected',reviewed_by=p_admin_telegram_user_id,
    admin_note=nullif(left(trim(coalesce(p_admin_note,'')),500),''),reviewed_at=now(),updated_at=now()
  where id=v_request.id;
  return jsonb_build_object('id',v_request.id,'action','rejected','product_id',v_product.id,'product_title',v_product.title);
end;
$function$;

revoke all on function public.thari_review_marketplace_featured_request(bigint,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.thari_review_marketplace_featured_request(bigint,uuid,text,integer,text) to service_role;
