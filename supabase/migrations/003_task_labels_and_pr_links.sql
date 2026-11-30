-- =============================================================================
-- Growth Sheet: Add task labels (Frontend / Backend) and PR links
-- =============================================================================

alter table public.tasks
  add column if not exists labels text[] not null default '{}',
  add column if not exists frontend_pr_url text,
  add column if not exists backend_pr_url text;

create index if not exists idx_tasks_labels
  on public.tasks using gin(labels);
