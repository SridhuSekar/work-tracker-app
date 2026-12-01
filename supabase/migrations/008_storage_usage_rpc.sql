-- =============================================================================
-- Growth Sheet: Real-time actual file storage & database size RPC
-- =============================================================================

drop function if exists public.get_user_storage_usage();

create or replace function public.get_user_storage_usage()
returns table (
  used_bytes bigint,
  file_count bigint,
  db_size_bytes bigint
)
language sql
security definer
set search_path = public, storage
as $$
  select
    coalesce(sum(coalesce((o.metadata ->> 'size')::bigint, 0)), 0)::bigint as used_bytes,
    count(*)::bigint as file_count,
    pg_database_size(current_database())::bigint as db_size_bytes
  from storage.objects o
  where o.bucket_id = 'growth-sheet'
    and (storage.foldername(o.name))[1] = auth.uid()::text;
$$;

grant execute on function public.get_user_storage_usage() to authenticated;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['task_attachments', 'tasks', 'attendance', 'user_dropdown_options']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end
$$;
