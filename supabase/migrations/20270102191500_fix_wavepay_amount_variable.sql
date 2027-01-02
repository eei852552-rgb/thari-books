create or replace function public.thari_submit_wavepay_reference(
  p_telegram_update_id bigint,
  p_telegram_user_id bigint,
  p_order_number bigint,
  p_transaction_reference text
)
returns jsonb
language plpgsql
set search_path to ''
as $function$
declare
  v_payment_id uuid;
  v_order_id uuid;
  v_amount integer;
  v_existing_amount integer;
  v_status text;
  v_existing_reference text;
  v_existing_proof text;
begin
  if p_telegram_update_id is null or p_telegram_user_id is null or p_order_number is null
     or pg_catalog.length(pg_catalog.btrim(coalesce(p_transaction_reference, ''))) < 3 then
    raise exception 'PAYMENT_REFERENCE_REQUIRED';
  end if;

  select p.id, p.amount_mmk, p.transaction_reference, p.proof_storage_path
    into v_payment_id, v_amount, v_existing_reference, v_existing_proof
  from public.payments p
  where p.telegram_update_id = p_telegram_update_id
  for update;
  if v_payment_id is not null then
    return pg_catalog.jsonb_build_object(
      'ok', true, 'duplicate', true, 'status', 'submitted',
      'payment_id', v_payment_id, 'order_number', p_order_number,
      'amount_mmk', v_amount, 'transaction_reference', v_existing_reference,
      'receipt_attached', v_existing_proof is not null
    );
  end if;

  select o.id, o.total_amount_mmk, o.status
    into v_order_id, v_amount, v_status
  from public.orders o
  join public.customers c on c.id = o.customer_id
  where o.order_number = p_order_number
    and c.telegram_user_id = p_telegram_user_id
  for update of o;

  if v_order_id is null then
    raise exception 'ORDER_NOT_FOUND_FOR_CUSTOMER';
  end if;
  if v_status <> 'pending_payment' then
    raise exception 'ORDER_NOT_AWAITING_PAYMENT';
  end if;

  -- Keep the order total in v_amount; SELECT INTO with no row nulls its targets.
  select p.id, p.amount_mmk, p.transaction_reference, p.proof_storage_path
    into v_payment_id, v_existing_amount, v_existing_reference, v_existing_proof
  from public.payments p
  where p.order_id = v_order_id and p.status = 'submitted'
  order by p.created_at desc
  limit 1
  for update;

  if v_payment_id is not null then
    return pg_catalog.jsonb_build_object(
      'ok', true, 'duplicate', true, 'status', 'submitted',
      'payment_id', v_payment_id, 'order_number', p_order_number,
      'amount_mmk', v_existing_amount, 'transaction_reference', v_existing_reference,
      'receipt_attached', v_existing_proof is not null
    );
  end if;

  if exists (
    select 1 from public.payments p
    where p.order_id = v_order_id and p.status = 'verified'
  ) then
    raise exception 'PAYMENT_ALREADY_SUBMITTED';
  end if;

  insert into public.payments (
    order_id, method, amount_mmk, transaction_reference, status, telegram_update_id
  ) values (
    v_order_id, 'WavePay', v_amount,
    pg_catalog.left(pg_catalog.btrim(p_transaction_reference), 120),
    'submitted', p_telegram_update_id
  ) returning id into v_payment_id;

  insert into public.audit_logs (
    actor_type, actor_reference, action, entity_type, entity_id, details
  ) values (
    'system', p_telegram_user_id::text, 'wavepay_reference_submitted',
    'payment', v_payment_id::text,
    pg_catalog.jsonb_build_object('order_number', p_order_number, 'amount_mmk', v_amount)
  );

  return pg_catalog.jsonb_build_object(
    'ok', true, 'duplicate', false, 'status', 'submitted',
    'payment_id', v_payment_id, 'order_number', p_order_number,
    'amount_mmk', v_amount, 'receipt_attached', false
  );
end;
$function$;