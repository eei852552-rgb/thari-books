-- The system monitor emits error-level events; allow the intended severity value.
alter table public.thari_operational_events
  drop constraint if exists thari_operational_events_severity_check;
alter table public.thari_operational_events
  add constraint thari_operational_events_severity_check
  check (severity = any (array['info'::text, 'warning'::text, 'error'::text, 'critical'::text]));
