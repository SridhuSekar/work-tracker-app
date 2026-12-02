-- =============================================================================
-- Growth Sheet: Consolidated Database Schema, RLS, Storage, RPCs & Realtime
-- Safe to run on both fresh and existing Supabase projects.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Helper: automatically update updated_at timestamps
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  is_admin boolean not null default false,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists is_admin boolean not null default false;

alter table public.profiles
  add column if not exists preferences jsonb not null default '{}'::jsonb;

create or replace function public.prevent_is_admin_self_change()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' and new.is_admin is true then
      new.is_admin = false;
    elsif tg_op = 'UPDATE' and new.is_admin is distinct from old.is_admin then
      new.is_admin = old.is_admin;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_is_admin on public.profiles;
create trigger trg_profiles_protect_is_admin
  before insert or update on public.profiles
  for each row execute function public.prevent_is_admin_self_change();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. user_dropdown_options (Attendance, Task Status, Task Type, Project)
-- -----------------------------------------------------------------------------
create table if not exists public.user_dropdown_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('attendance', 'task_status', 'task_type', 'project')),
  label text not null check (length(trim(label)) > 0),
  color text not null default '#3b82f6' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order integer not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_user_dropdown_option unique (user_id, category, label)
);

alter table public.user_dropdown_options
  drop constraint if exists user_dropdown_options_category_check;

alter table public.user_dropdown_options
  add constraint user_dropdown_options_category_check
  check (category in ('attendance', 'task_status', 'task_type', 'project'));

create index if not exists idx_user_dropdown_options_user_cat
  on public.user_dropdown_options(user_id, category, sort_order);

drop trigger if exists trg_user_dropdown_options_updated_at on public.user_dropdown_options;
create trigger trg_user_dropdown_options_updated_at
  before update on public.user_dropdown_options
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. attendance
-- -----------------------------------------------------------------------------
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  attendance_date date not null,
  status text not null check (length(trim(status)) > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_attendance_user_date unique (user_id, attendance_date)
);

create index if not exists idx_attendance_user_date
  on public.attendance(user_id, attendance_date);

drop trigger if exists trg_attendance_updated_at on public.attendance;
create trigger trg_attendance_updated_at
  before update on public.attendance
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. tasks
-- -----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_date date not null,
  ticket_id text,
  title text not null check (length(trim(title)) > 0),
  description text,
  ticket_url text,
  task_type text,
  project_name text,
  labels text[] not null default '{}',
  frontend_pr_url text,
  backend_pr_url text,
  status text not null check (length(trim(status)) > 0),
  comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasks
  add column if not exists task_type text,
  add column if not exists project_name text,
  add column if not exists labels text[] not null default '{}',
  add column if not exists frontend_pr_url text,
  add column if not exists backend_pr_url text;

create index if not exists idx_tasks_user_date
  on public.tasks(user_id, task_date);

create index if not exists idx_tasks_user_status
  on public.tasks(user_id, status);

create index if not exists idx_tasks_user_ticket
  on public.tasks(user_id, ticket_id);

create index if not exists idx_tasks_user_task_type
  on public.tasks(user_id, task_type);

create index if not exists idx_tasks_user_project_name
  on public.tasks(user_id, project_name);

create index if not exists idx_tasks_labels
  on public.tasks using gin(labels);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. task_attachments (max 1 MB = 1048576 bytes)
-- -----------------------------------------------------------------------------
create table if not exists public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null check (length(trim(file_name)) > 0),
  file_path text not null check (length(trim(file_path)) > 0),
  file_type text not null check (file_type in ('image/png', 'image/jpeg', 'image/webp')),
  file_size bigint not null check (file_size > 0 and file_size <= 1048576),
  created_at timestamptz not null default now()
);

alter table public.task_attachments
  drop constraint if exists task_attachments_file_size_check;

alter table public.task_attachments
  add constraint task_attachments_file_size_check
  check (file_size > 0 and file_size <= 1048576);

create index if not exists idx_task_attachments_task_id
  on public.task_attachments(task_id);

create index if not exists idx_task_attachments_user_id
  on public.task_attachments(user_id);

-- -----------------------------------------------------------------------------
-- 6. Trigger: auto-create profile & default dropdown options on user signup
-- -----------------------------------------------------------------------------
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 7. Privileges & Row Level Security (RLS)
-- -----------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_dropdown_options to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.task_attachments to authenticated;

alter table public.profiles enable row level security;
alter table public.user_dropdown_options enable row level security;
alter table public.attendance enable row level security;
alter table public.tasks enable row level security;
alter table public.task_attachments enable row level security;

-- profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete to authenticated
  using (auth.uid() = id);

-- user_dropdown_options policies
drop policy if exists "dropdown_options_select_own" on public.user_dropdown_options;
create policy "dropdown_options_select_own"
  on public.user_dropdown_options for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "dropdown_options_insert_own" on public.user_dropdown_options;
create policy "dropdown_options_insert_own"
  on public.user_dropdown_options for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "dropdown_options_update_own" on public.user_dropdown_options;
create policy "dropdown_options_update_own"
  on public.user_dropdown_options for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "dropdown_options_delete_own" on public.user_dropdown_options;
create policy "dropdown_options_delete_own"
  on public.user_dropdown_options for delete to authenticated
  using (auth.uid() = user_id);

-- attendance policies
drop policy if exists "attendance_select_own" on public.attendance;
create policy "attendance_select_own"
  on public.attendance for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "attendance_insert_own" on public.attendance;
create policy "attendance_insert_own"
  on public.attendance for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "attendance_update_own" on public.attendance;
create policy "attendance_update_own"
  on public.attendance for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "attendance_delete_own" on public.attendance;
create policy "attendance_delete_own"
  on public.attendance for delete to authenticated
  using (auth.uid() = user_id);

-- tasks policies
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete to authenticated
  using (auth.uid() = user_id);

-- task_attachments policies
drop policy if exists "task_attachments_select_own" on public.task_attachments;
create policy "task_attachments_select_own"
  on public.task_attachments for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "task_attachments_insert_own" on public.task_attachments;
create policy "task_attachments_insert_own"
  on public.task_attachments for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.user_id = auth.uid()
    )
  );

drop policy if exists "task_attachments_update_own" on public.task_attachments;
create policy "task_attachments_update_own"
  on public.task_attachments for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "task_attachments_delete_own" on public.task_attachments;
create policy "task_attachments_delete_own"
  on public.task_attachments for delete to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 8. Private Storage Bucket: growth-sheet (1 MB limit) & Storage RLS
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'growth-sheet',
  'growth-sheet',
  false,
  1048576,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 1048576,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists "growth_sheet_storage_select_own" on storage.objects;
create policy "growth_sheet_storage_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "growth_sheet_storage_insert_own" on storage.objects;
create policy "growth_sheet_storage_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "growth_sheet_storage_update_own" on storage.objects;
create policy "growth_sheet_storage_update_own"
  on storage.objects for update to authenticated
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
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'growth-sheet'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- -----------------------------------------------------------------------------
-- 9. Storage & Database Usage RPCs
-- -----------------------------------------------------------------------------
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

drop function if exists public.get_user_db_breakdown();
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

-- -----------------------------------------------------------------------------
-- 10. Realtime Publication
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 11. Multi-Tenant Client Configurations (Admin-Managed)
-- -----------------------------------------------------------------------------
create table if not exists public.tenant_configs (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  label text not null default '',
  supabase_url text not null,
  supabase_anon_key text not null,
  is_active boolean not null default true,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_tenant_configs_email_lower
  on public.tenant_configs (lower(user_email));

drop trigger if exists trg_tenant_configs_updated_at on public.tenant_configs;
create trigger trg_tenant_configs_updated_at
  before update on public.tenant_configs
  for each row execute function public.set_updated_at();

alter table public.tenant_configs enable row level security;

grant select, insert, update, delete on table public.tenant_configs to authenticated;

drop policy if exists "tenant_configs_admin_select" on public.tenant_configs;
create policy "tenant_configs_admin_select"
  on public.tenant_configs for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

drop policy if exists "tenant_configs_admin_insert" on public.tenant_configs;
create policy "tenant_configs_admin_insert"
  on public.tenant_configs for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

drop policy if exists "tenant_configs_admin_update" on public.tenant_configs;
create policy "tenant_configs_admin_update"
  on public.tenant_configs for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

drop policy if exists "tenant_configs_admin_delete" on public.tenant_configs;
create policy "tenant_configs_admin_delete"
  on public.tenant_configs for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

drop function if exists public.get_my_tenant_config();
create or replace function public.get_my_tenant_config()
returns table (
  supabase_url text,
  supabase_anon_key text,
  label text
)
language sql
security definer
set search_path = public
as $$
  select
    tc.supabase_url,
    tc.supabase_anon_key,
    tc.label
  from public.tenant_configs tc
  where lower(tc.user_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and tc.is_active = true
  limit 1;
$$;

grant execute on function public.get_my_tenant_config() to authenticated;

-- -----------------------------------------------------------------------------
-- 12. Pending Access Requests (Unconfigured Users Who Attempted Sign-In)
-- -----------------------------------------------------------------------------
create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  full_name text,
  avatar_url text,
  status text not null default 'pending' check (status in ('pending', 'configured', 'dismissed')),
  last_requested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_access_requests_email_lower
  on public.access_requests (lower(user_email));

drop trigger if exists trg_access_requests_updated_at on public.access_requests;
create trigger trg_access_requests_updated_at
  before update on public.access_requests
  for each row execute function public.set_updated_at();

alter table public.access_requests enable row level security;

grant select, update, delete on table public.access_requests to authenticated;

drop policy if exists "access_requests_admin_select" on public.access_requests;
create policy "access_requests_admin_select"
  on public.access_requests for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

drop policy if exists "access_requests_admin_update" on public.access_requests;
create policy "access_requests_admin_update"
  on public.access_requests for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

drop policy if exists "access_requests_admin_delete" on public.access_requests;
create policy "access_requests_admin_delete"
  on public.access_requests for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

drop function if exists public.record_access_request();
create or replace function public.record_access_request()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text;
  v_name text;
  v_avatar text;
begin
  v_email := lower(coalesce(auth.jwt() ->> 'email', ''));
  if v_email = '' then
    return;
  end if;

  select
    coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
    coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture')
  into v_name, v_avatar
  from auth.users u
  where u.id = auth.uid();

  insert into public.access_requests (user_email, full_name, avatar_url, status, last_requested_at)
  values (v_email, v_name, v_avatar, 'pending', now())
  on conflict ((lower(user_email))) do update
  set
    full_name = coalesce(excluded.full_name, public.access_requests.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.access_requests.avatar_url),
    status = case
      when public.access_requests.status = 'dismissed' then 'pending'
      else public.access_requests.status
    end,
    last_requested_at = now();
end;
$$;

grant execute on function public.record_access_request() to authenticated;

create or replace function public.mark_access_request_configured()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.access_requests
  set status = 'configured'
  where lower(user_email) = lower(new.user_email)
    and status = 'pending';
  return new;
end;
$$;

drop trigger if exists trg_tenant_configs_mark_request on public.tenant_configs;
create trigger trg_tenant_configs_mark_request
  after insert or update on public.tenant_configs
  for each row execute function public.mark_access_request_configured();
