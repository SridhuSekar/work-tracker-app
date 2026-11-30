-- =============================================================================
-- Growth Sheet: Add customizable Task Type dropdown (Task, Improvement, Bug, Feature, Sub Task)
-- =============================================================================

alter table public.user_dropdown_options
  drop constraint if exists user_dropdown_options_category_check;

alter table public.user_dropdown_options
  add constraint user_dropdown_options_category_check
  check (category in ('attendance', 'task_status', 'task_type'));

alter table public.tasks
  add column if not exists task_type text;

create index if not exists idx_tasks_user_task_type
  on public.tasks(user_id, task_type);

-- Update signup trigger to also seed default task_type options for new users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
  set
    full_name = excluded.full_name,
    email = excluded.email,
    avatar_url = excluded.avatar_url;

  insert into public.user_dropdown_options (user_id, category, label, color, sort_order, is_default)
  values
    (new.id, 'attendance', 'Worked', '#3b82f6', 1, true),
    (new.id, 'attendance', 'Work From Home', '#1d4ed8', 2, false),
    (new.id, 'attendance', 'Sick Leave', '#f97316', 3, false),
    (new.id, 'attendance', 'Casual Leave', '#ef4444', 4, false),
    (new.id, 'attendance', 'Earned Leave', '#eab308', 5, false),
    (new.id, 'attendance', 'Public Holiday', '#a855f7', 6, false),
    (new.id, 'attendance', 'Weekend', '#64748b', 7, false),
    (new.id, 'task_status', 'New', '#ef4444', 1, true),
    (new.id, 'task_status', 'In Progress', '#22c55e', 2, false),
    (new.id, 'task_status', 'Completed', '#15803d', 3, false),
    (new.id, 'task_status', 'Hold', '#eab308', 4, false),
    (new.id, 'task_status', 'Blocked', '#b91c1c', 5, false),
    (new.id, 'task_type', 'Task', '#2563eb', 1, true),
    (new.id, 'task_type', 'Improvement', '#0ea5e9', 2, false),
    (new.id, 'task_type', 'Bug', '#ef4444', 3, false),
    (new.id, 'task_type', 'Feature', '#8b5cf6', 4, false),
    (new.id, 'task_type', 'Sub Task', '#14b8a6', 5, false)
  on conflict (user_id, category, label) do nothing;

  return new;
end;
$$;
