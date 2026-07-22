alter table public.profiles
  add column if not exists username text;

alter table public.profiles
  drop constraint if exists profiles_username_format;

alter table public.profiles
  add constraint profiles_username_format
  check (
    username is null
    or (username = lower(username) and username ~ '^[a-z0-9_]{3,20}$')
  );

create unique index if not exists profiles_username_unique_idx
  on public.profiles (username)
  where username is not null;

create schema if not exists private;

create table if not exists private.username_auth_rate_limits (
  key_hash text primary key,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  window_started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table private.username_auth_rate_limits enable row level security;
revoke all on table private.username_auth_rate_limits from public, anon, authenticated;

create or replace function public.consume_username_auth_rate_limit(
  p_key_hash text,
  p_max_attempts integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = private, public, pg_temp
as $$
declare
  current_attempt_count integer;
begin
  if p_max_attempts < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit configuration';
  end if;

  insert into private.username_auth_rate_limits as limits (
    key_hash,
    attempt_count,
    window_started_at,
    updated_at
  )
  values (p_key_hash, 1, now(), now())
  on conflict (key_hash) do update
  set
    attempt_count = case
      when limits.window_started_at < now() - make_interval(secs => p_window_seconds) then 1
      else limits.attempt_count + 1
    end,
    window_started_at = case
      when limits.window_started_at < now() - make_interval(secs => p_window_seconds) then now()
      else limits.window_started_at
    end,
    updated_at = now()
  returning attempt_count into current_attempt_count;

  return current_attempt_count <= p_max_attempts;
end;
$$;

revoke all on function public.consume_username_auth_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_username_auth_rate_limit(text, integer, integer) to service_role;
