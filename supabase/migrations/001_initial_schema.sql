-- =============================================================================
-- Growth Sheet: Initial Database Schema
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. user_dropdown_options (customizable & synced Attendance / Task Status)
-- -----------------------------------------------------------------------------
create table if not exists public.user_dropdown_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('attendance', 'task_status')),
  label text not null check (length(trim(label)) > 0),
  color text not null default '#3b82f6' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order integer not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_user_dropdown_option unique (user_id, category, label)
);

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
  status text not null check (length(trim(status)) > 0),
  comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_date
  on public.tasks(user_id, task_date);

create index if not exists idx_tasks_user_status
  on public.tasks(user_id, status);

create index if not exists idx_tasks_user_ticket
  on public.tasks(user_id, ticket_id);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. task_attachments
-- -----------------------------------------------------------------------------
create table if not exists public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null check (length(trim(file_name)) > 0),
  file_path text not null check (length(trim(file_path)) > 0),
  file_type text not null check (file_type in ('image/png', 'image/jpeg', 'image/webp')),
  file_size bigint not null check (file_size > 0 and file_size <= 5242880),
  created_at timestamptz not null default now()
);

create index if not exists idx_task_attachments_task_id
  on public.task_attachments(task_id);

create index if not exists idx_task_attachments_user_id
  on public.task_attachments(user_id);

-- -----------------------------------------------------------------------------
-- Trigger: auto-create profile & default dropdown options on user signup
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
    (new.id, 'task_status', 'Blocked', '#b91c1c', 5, false)
  on conflict (user_id, category, label) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
