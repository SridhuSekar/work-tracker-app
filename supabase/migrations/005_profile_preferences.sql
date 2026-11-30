-- =============================================================================
-- Growth Sheet: Add preferences JSONB column to profiles for cross-device sync
-- =============================================================================

alter table public.profiles
  add column if not exists preferences jsonb not null default '{}'::jsonb;
