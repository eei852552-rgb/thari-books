
create or replace function public.thari_bot_claim_update_and_rate_limit(
  p_bot_code text,
  p_update_id bigint,
  p_user_id bigint,
  p_limit integer default 8,
  p_window_seconds integer default 60
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_inserted bigint;
  v_count integer;
  v_registry_code text;
begin
  if p_bot_code not in ('catalog_bot','image_quality_bot','copyright_content_bot')
     or p_update_id is null or p_update_id < 0
     or p_user_id is null or p_user_id <= 0
     or p_limit < 1 or p_limit > 100
     or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'invalid rate limit arguments';
  end if;

  v_registry_code := case when p_bot_code='catalog_bot' then 'catalog_manager_bot' else p_bot_code end;
  if not exists (
    select 1 from public.thari_bot_registry
    where bot_code=v_registry_code
      and status='active'
      and access_scope->>'execution_enabled'='true'
  ) then
    raise exception 'BOT_EXECUTION_DISABLED';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_bot_code || ':' || p_user_id::text, 0)
  );

  insert into private.thari_bot_rate_events(bot_code,update_id,user_id)
  values(p_bot_code,p_update_id,p_user_id)
  on conflict(bot_code,update_id) do nothing
  returning update_id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('duplicate',true,'allowed',false,'remaining',0);
  end if;

  select count(*)::integer into v_count
  from private.thari_bot_rate_events
  where bot_code=p_bot_code
    and user_id=p_user_id
    and occurred_at > pg_catalog.now() - pg_catalog.make_interval(secs=>p_window_seconds);

  if v_count > p_limit then
    return jsonb_build_object('duplicate',false,'allowed',false,'remaining',0);
  end if;

  if mod(p_update_id,100)=0 then
    delete from private.thari_bot_rate_events
    where occurred_at < pg_catalog.now() - interval '7 days';
  end if;

  return jsonb_build_object('duplicate',false,'allowed',true,'remaining',greatest(0,p_limit-v_count));
end;
$function$;

revoke all on function public.thari_bot_claim_update_and_rate_limit(text,bigint,bigint,integer,integer)
  from public,anon,authenticated;
grant execute on function public.thari_bot_claim_update_and_rate_limit(text,bigint,bigint,integer,integer)
  to service_role;
