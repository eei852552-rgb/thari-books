create table if not exists public.thari_book_announcement_logs (
  book_id uuid primary key references public.books(id) on delete restrict,
  status text not null default 'sending'
    check (status in ('sending', 'sent', 'failed')),
  telegram_message_id bigint,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.thari_book_announcement_logs enable row level security;
revoke all on table public.thari_book_announcement_logs from anon, authenticated;
grant select, insert, update on table public.thari_book_announcement_logs to service_role;

comment on table public.thari_book_announcement_logs is
  'Idempotency and delivery audit for public Telegram announcements made after CEO-approved book publication. No buyer-facing access.';
