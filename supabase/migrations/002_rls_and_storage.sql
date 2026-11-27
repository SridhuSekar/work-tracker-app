-- =============================================================================
-- Growth Sheet: Row Level Security (RLS) & Private Storage Policies
-- =============================================================================

-- Grant table privileges to authenticated role (RLS enforces per-user row access)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_dropdown_options to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.task_attachments to authenticated;

-- Enable RLS on all user-owned tables
alter table public.profiles enable row level security;
alter table public.user_dropdown_options enable row level security;
alter table public.attendance enable row level security;
alter table public.tasks enable row level security;
alter table public.task_attachments enable row level security;

-- -----------------------------------------------------------------------------
-- 1. profiles policies
-- -----------------------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using (auth.uid() = id);

-- -----------------------------------------------------------------------------
-- 2. user_dropdown_options policies
-- -----------------------------------------------------------------------------
drop policy if exists "dropdown_options_select_own" on public.user_dropdown_options;
create policy "dropdown_options_select_own"
  on public.user_dropdown_options for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "dropdown_options_insert_own" on public.user_dropdown_options;
create policy "dropdown_options_insert_own"
  on public.user_dropdown_options for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "dropdown_options_update_own" on public.user_dropdown_options;
create policy "dropdown_options_update_own"
  on public.user_dropdown_options for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "dropdown_options_delete_own" on public.user_dropdown_options;
create policy "dropdown_options_delete_own"
  on public.user_dropdown_options for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 3. attendance policies
-- -----------------------------------------------------------------------------
drop policy if exists "attendance_select_own" on public.attendance;
create policy "attendance_select_own"
  on public.attendance for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "attendance_insert_own" on public.attendance;
create policy "attendance_insert_own"
  on public.attendance for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "attendance_update_own" on public.attendance;
create policy "attendance_update_own"
  on public.attendance for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "attendance_delete_own" on public.attendance;
create policy "attendance_delete_own"
  on public.attendance for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. tasks policies
-- -----------------------------------------------------------------------------
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 5. task_attachments policies
-- -----------------------------------------------------------------------------
drop policy if exists "task_attachments_select_own" on public.task_attachments;
create policy "task_attachments_select_own"
  on public.task_attachments for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "task_attachments_insert_own" on public.task_attachments;
create policy "task_attachments_insert_own"
  on public.task_attachments for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );

drop policy if exists "task_attachments_update_own" on public.task_attachments;
create policy "task_attachments_update_own"
  on public.task_attachments for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "task_attachments_delete_own" on public.task_attachments;
create policy "task_attachments_delete_own"
  on public.task_attachments for delete
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 6. Private Storage Bucket: growth-sheet
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'growth-sheet',
  'growth-sheet',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

-- Storage RLS: users can only access objects under growth-sheet/<auth.uid()>/...
drop policy if exists "growth_sheet_storage_select_own" on storage.objects;
create policy "growth_sheet_storage_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "growth_sheet_storage_insert_own" on storage.objects;
create policy "growth_sheet_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "growth_sheet_storage_update_own" on storage.objects;
create policy "growth_sheet_storage_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "growth_sheet_storage_delete_own" on storage.objects;
create policy "growth_sheet_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
