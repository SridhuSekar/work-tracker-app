-- =============================================================================
-- Growth Sheet: Per-table row count & size breakdown RPC for DB management
-- =============================================================================

create or replace function public.get_user_db_breakdown()
returns table (
  table_name text,
  row_count bigint,
  total_bytes bigint
)
language sql
security definer
set search_path = public
as $$
  select
    'tasks'::text as table_name,
    (select count(*) from public.tasks where user_id = auth.uid())::bigint as row_count,
    pg_total_relation_size('public.tasks'::regclass)::bigint as total_bytes
  union all
  select
    'task_attachments'::text as table_name,
    (select count(*) from public.task_attachments where user_id = auth.uid())::bigint as row_count,
    pg_total_relation_size('public.task_attachments'::regclass)::bigint as total_bytes
  union all
  select
    'attendance'::text as table_name,
    (select count(*) from public.attendance where user_id = auth.uid())::bigint as row_count,
    pg_total_relation_size('public.attendance'::regclass)::bigint as total_bytes
  union all
  select
    'user_dropdown_options'::text as table_name,
    (select count(*) from public.user_dropdown_options where user_id = auth.uid())::bigint as row_count,
    pg_total_relation_size('public.user_dropdown_options'::regclass)::bigint as total_bytes;
$$;

grant execute on function public.get_user_db_breakdown() to authenticated;
