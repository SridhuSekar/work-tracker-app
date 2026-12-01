-- =============================================================================
-- Growth Sheet: Add customizable Project dropdown & project_name column on tasks
-- =============================================================================

alter table public.user_dropdown_options
  drop constraint if exists user_dropdown_options_category_check;

alter table public.user_dropdown_options
  add constraint user_dropdown_options_category_check
  check (category in ('attendance', 'task_status', 'task_type', 'project'));

alter table public.tasks
  add column if not exists project_name text;

create index if not exists idx_tasks_user_project_name
  on public.tasks(user_id, project_name);
