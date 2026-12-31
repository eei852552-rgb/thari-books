
create or replace function public.thari_marketplace_order_action(
  p_order_id uuid,
  p_actor_telegram_user_id bigint,
  p_action text,
  p_note text default null,
  p_payment_reference text default null
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_order public.marketplace_orders%rowtype;
  v_seller public.marketplace_sellers%rowtype;
  v_actor text;
  v_next text;
  v_payment text;
  v_previous text;
  v_is_staff boolean := false;
  v_event_note text;
begin
  select * into v_order from public.marketplace_orders where id=p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  v_previous:=v_order.status;
  select * into v_seller from public.marketplace_sellers where id=v_order.seller_id;
  if not found then raise exception 'SELLER_NOT_FOUND'; end if;

  if p_actor_telegram_user_id=v_order.buyer_telegram_user_id then
    v_actor:='buyer';
  elsif p_actor_telegram_user_id=v_seller.telegram_user_id then
    v_actor:='seller';
  else
    select exists (
      select 1 from public.marketplace_seller_staff st
      where st.seller_id=v_seller.id and st.telegram_user_id=p_actor_telegram_user_id
        and st.status='active' and st.role='order_manager'
    ) into v_is_staff;
    if v_is_staff and p_action in ('accept','reject','ship','complete')
       and v_seller.status='approved' and v_seller.rights_confirmed is true
       and v_seller.plan_code='business' and v_seller.subscription_status='active'
       and v_seller.subscription_expires_at > now() then
      v_actor:='staff';
    else raise exception 'NOT_ORDER_PARTICIPANT'; end if;
  end if;

  v_next:=v_order.status; v_payment:=v_order.payment_status;
  if p_action='accept' and v_actor in ('seller','staff') and v_order.status='submitted' then v_next:='accepted';
  elsif p_action='reject' and v_actor in ('seller','staff') and v_order.status='submitted' then v_next:='rejected';
  elsif p_action='report_payment' and v_actor='buyer' and v_order.status='accepted' and v_order.payment_status='not_reported' then v_payment:='reported';
  elsif p_action='verify_payment' and v_actor='seller' and v_order.status='accepted' and v_order.payment_status='reported' then v_payment:='verified'; v_next:='paid';
  elsif p_action='processing' and v_actor='seller' and v_order.status='paid' and v_order.payment_status='verified' then v_next:='processing';
  elsif p_action='ship' and v_actor in ('seller','staff') and v_order.status in ('paid','processing') and v_order.payment_status='verified'
    and nullif(trim(coalesce(p_note,'')),'') is not null and nullif(trim(coalesce(p_payment_reference,'')),'') is not null then v_next:='shipped';
  elsif p_action='complete' and v_actor in ('seller','staff') and v_order.status in ('paid','processing','shipped') and v_order.payment_status='verified' then v_next:='completed';
  else raise exception 'INVALID_ORDER_TRANSITION'; end if;

  update public.marketplace_orders set status=v_next,payment_status=v_payment,
    payment_reference=case when p_action='report_payment' then nullif(left(coalesce(p_payment_reference,''),120),'') else payment_reference end,
    seller_note=case when v_actor in ('seller','staff') and p_note is not null then left(p_note,500) else seller_note end,
    delivery_note=case when p_action='complete' then nullif(left(coalesce(p_note,''),1000),'') else delivery_note end,
    shipping_carrier=case when p_action='ship' then left(trim(p_note),100) else shipping_carrier end,
    tracking_number=case when p_action='ship' then left(trim(p_payment_reference),120) else tracking_number end,
    accepted_at=case when p_action='accept' then now() else accepted_at end,
    rejected_at=case when p_action='reject' then now() else rejected_at end,
    paid_at=case when p_action='verify_payment' then now() else paid_at end,
    shipped_at=case when p_action='ship' then now() else shipped_at end,
    fulfilled_at=case when p_action='complete' then now() else fulfilled_at end,updated_at=now()
  where id=p_order_id returning * into v_order;

  v_event_note:=coalesce(nullif(left(coalesce(p_note,''),500),''),nullif(left(coalesce(p_payment_reference,''),120),''));
  if v_actor='staff' then v_event_note:=left('Staff Telegram ID '||p_actor_telegram_user_id::text||': '||coalesce(v_event_note,''),500); end if;
  insert into public.marketplace_order_events(order_id,actor_type,actor_telegram_user_id,action,previous_status,new_status,note)
  values(v_order.id,v_actor,p_actor_telegram_user_id,p_action,v_previous,v_order.status,v_event_note);

  return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'status',v_order.status,
    'payment_status',v_order.payment_status,'buyer_telegram_user_id',v_order.buyer_telegram_user_id,
    'seller_telegram_user_id',v_seller.telegram_user_id,'seller_wavepay_phone',v_seller.wavepay_phone,
    'buyer_name',v_order.buyer_display_name,'product_id',v_order.product_id,'quantity',v_order.quantity,
    'total_amount_mmk',v_order.total_amount_mmk,'payment_reference',v_order.payment_reference,
    'delivery_note',v_order.delivery_note,'seller_name',v_seller.display_name,
    'shipping_carrier',v_order.shipping_carrier,'tracking_number',v_order.tracking_number,'actor_type',v_actor);
end;
$function$;

revoke all on function public.thari_marketplace_order_action(uuid,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.thari_marketplace_order_action(uuid,bigint,text,text,text) to service_role;
