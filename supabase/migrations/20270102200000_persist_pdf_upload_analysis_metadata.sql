alter table public.thari_book_upload_sessions
  add column if not exists analysis_metadata jsonb,
  add column if not exists analysis_status text not null default 'pending',
  add column if not exists analysis_error text,
  add column if not exists analyzed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.thari_book_upload_sessions'::regclass
      and conname = 'thari_book_upload_sessions_analysis_status_check'
  ) then
    alter table public.thari_book_upload_sessions
      add constraint thari_book_upload_sessions_analysis_status_check
      check (analysis_status in ('pending', 'completed', 'failed'));
  end if;
end
$$;

comment on column public.thari_book_upload_sessions.analysis_metadata is
  'Gemini-extracted book metadata for CEO review; private temporary upload session only.';
comment on column public.thari_book_upload_sessions.analysis_status is
  'PDF metadata extraction state: pending, completed, or failed.';
