create or replace function public.thari_admin_publish_book(
  p_admin_telegram_user_id bigint,
  p_book_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_book public.books%rowtype;
begin
  if p_admin_telegram_user_id is null or not exists (
    select 1 from public.thari_admins a
    where a.telegram_user_id = p_admin_telegram_user_id
      and a.enabled = true
  ) then
    raise exception using errcode = '42501', message = 'ADMIN_ONLY';
  end if;

  select * into v_book
  from public.books
  where id = p_book_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'BOOK_NOT_FOUND';
  end if;

  if v_book.status <> 'draft' then
    raise exception using errcode = '55000', message = 'BOOK_NOT_DRAFT';
  end if;

  if v_book.pdf_storage_path is null or length(trim(v_book.pdf_storage_path)) = 0 then
    raise exception using errcode = '23514', message = 'BOOK_PDF_REQUIRED';
  end if;

  update public.books
  set status = 'published', updated_at = pg_catalog.now()
  where id = p_book_id;

  return pg_catalog.jsonb_build_object(
    'book_id', v_book.id,
    'title', v_book.title,
    'price_mmk', v_book.price_mmk,
    'status', 'published'
  );
end;
$$;

revoke all on function public.thari_admin_publish_book(bigint, uuid) from public, anon, authenticated;
grant execute on function public.thari_admin_publish_book(bigint, uuid) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thari-book-covers',
  'thari-book-covers',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
