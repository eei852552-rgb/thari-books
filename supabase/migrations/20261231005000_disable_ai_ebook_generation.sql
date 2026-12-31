
create or replace function public.thari_schedule_daily_ebook()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
begin
  return jsonb_build_object(
    'disabled',true,
    'reason','manual_ebook_creation_only',
    'projects_created',0,
    'message','AI E-book generation and automated E-book production are disabled by owner policy.'
  );
end;
$function$;

revoke all on function public.thari_schedule_daily_ebook() from public,anon,authenticated;
grant execute on function public.thari_schedule_daily_ebook() to service_role;
