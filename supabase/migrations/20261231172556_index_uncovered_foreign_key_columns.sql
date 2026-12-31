-- Index uncovered foreign-key columns to keep joins and referential checks efficient.
create index if not exists thari_worker_tasks_origin_bot_code_idx on private.thari_worker_tasks (origin_bot_code);
create index if not exists thari_worker_tasks_parent_task_id_idx on private.thari_worker_tasks (parent_task_id);
create index if not exists marketplace_featured_requests_seller_id_idx on public.marketplace_featured_requests (seller_id);
create index if not exists marketplace_subscription_payments_plan_code_idx on public.marketplace_subscription_payments (plan_code);
create index if not exists thari_access_locks_incident_id_idx on public.thari_access_locks (incident_id);
create index if not exists thari_admin_approvals_incident_id_idx on public.thari_admin_approvals (incident_id);
create index if not exists thari_bot_registry_department_id_idx on public.thari_bot_registry (department_id);
create index if not exists thari_ebook_jobs_depends_on_job_id_idx on public.thari_ebook_jobs (depends_on_job_id);
create index if not exists thari_ebook_jobs_ebook_id_idx on public.thari_ebook_jobs (ebook_id);
create index if not exists thari_ebook_projects_category_id_idx on public.thari_ebook_projects (category_id);
create index if not exists thari_ebook_projects_linked_book_id_idx on public.thari_ebook_projects (linked_book_id);
create index if not exists thari_operational_events_department_id_idx on public.thari_operational_events (department_id);
