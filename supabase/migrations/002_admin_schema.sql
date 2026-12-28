-- =============================================================================
-- Growth Sheet: Admin / Registry Database Schema
-- Run ONLY on your primary Admin (and Demo) Supabase project AFTER 001_schema.sql.
-- Do NOT run this file on client Supabase databases.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Admin flag on profiles & self-escalation protection
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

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

-- -----------------------------------------------------------------------------
-- 2. Multi-Tenant Client Configurations (Admin-Managed)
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

drop function if exists public.is_tenant_active(text, text);
create or replace function public.is_tenant_active(p_email text, p_supabase_url text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.tenant_configs tc
    where lower(tc.user_email) = lower(trim(coalesce(p_email, '')))
      and rtrim(trim(tc.supabase_url), '/') = rtrim(trim(coalesce(p_supabase_url, '')), '/')
      and tc.is_active = true
  );
$$;

grant execute on function public.is_tenant_active(text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Pending Access Requests (Unconfigured Users Who Attempted Sign-In)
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

drop function if exists public.admin_delete_tenant_and_user(uuid);
create or replace function public.admin_delete_tenant_and_user(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text;
  v_target_uid uuid;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  ) then
    raise exception 'Admin privileges required.';
  end if;

  select lower(tc.user_email)
  into v_email
  from public.tenant_configs tc
  where tc.id = p_tenant_id;

  if v_email is null then
    return;
  end if;

  delete from public.tenant_configs where id = p_tenant_id;
  delete from public.access_requests where lower(user_email) = v_email;

  select u.id
  into v_target_uid
  from auth.users u
  where lower(u.email) = v_email
  limit 1;

  if v_target_uid is not null and v_target_uid <> auth.uid() then
    delete from auth.users where id = v_target_uid;
  end if;
end;
$$;

grant execute on function public.admin_delete_tenant_and_user(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Grant Admin Role (replace with your Google sign-in email and run once)
-- -----------------------------------------------------------------------------
-- update public.profiles p
-- set is_admin = true
-- from auth.users u
-- where p.id = u.id
--   and lower(u.email) = lower('your-admin-email@gmail.com')
-- returning p.id, u.email, p.is_admin;
