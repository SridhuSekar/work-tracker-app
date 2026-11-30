-- =============================================================================
-- Growth Sheet: Reduce max screenshot attachment size to 1 MB (1048576 bytes)
-- =============================================================================

alter table public.task_attachments
  drop constraint if exists task_attachments_file_size_check;

alter table public.task_attachments
  add constraint task_attachments_file_size_check
  check (file_size > 0 and file_size <= 1048576);

update storage.buckets
set file_size_limit = 1048576
where id = 'growth-sheet';
