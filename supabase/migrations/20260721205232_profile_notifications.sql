-- Persistent, in-app notifications for activity in a user's groups.
-- A notification is created exactly once when a game becomes completed.

alter table public.profiles
  add column if not exists notification_enabled boolean not null default true;

revoke update on table public.profiles from authenticated;
grant update (notification_enabled) on table public.profiles to authenticated;

drop policy if exists profiles_update_own_notification_setting on public.profiles;
create policy profiles_update_own_notification_setting
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, group_id, game_id)
);

create index if not exists user_notifications_user_created_idx
  on public.user_notifications (user_id, created_at desc);

alter table public.user_notifications enable row level security;
revoke all on table public.user_notifications from anon, authenticated;
grant select on table public.user_notifications to authenticated;
grant update (read_at) on table public.user_notifications to authenticated;

drop policy if exists user_notifications_read_own on public.user_notifications;
create policy user_notifications_read_own
on public.user_notifications
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists user_notifications_mark_own_read on public.user_notifications;
create policy user_notifications_mark_own_read
on public.user_notifications
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create or replace function public.notify_group_members_when_game_completed()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_name text;
begin
  if not new.completed or (tg_op = 'UPDATE' and old.completed) then
    return new;
  end if;

  select coalesce(nullif(trim(name), ''), username, 'Un jugador')
  into actor_name
  from public.profiles
  where id = new.user_id;

  insert into public.user_notifications (user_id, actor_id, group_id, game_id, message)
  select
    membership.user_id,
    new.user_id,
    membership.group_id,
    new.id,
    coalesce(actor_name, 'Un jugador') || ' ha completado la palabra de hoy'
  from public.group_members membership
  join public.group_members actor_membership
    on actor_membership.group_id = membership.group_id
   and actor_membership.user_id = new.user_id
  join public.profiles recipient on recipient.id = membership.user_id
  where membership.user_id <> new.user_id
    and recipient.notification_enabled = true
  on conflict (user_id, group_id, game_id) do nothing;

  return new;
end;
$$;

revoke all on function public.notify_group_members_when_game_completed() from public, anon, authenticated;

drop trigger if exists games_notify_group_members_when_completed on public.games;
create trigger games_notify_group_members_when_completed
after insert or update of completed on public.games
for each row execute function public.notify_group_members_when_game_completed();
