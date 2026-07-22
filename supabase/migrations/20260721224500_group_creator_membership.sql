-- A group must be readable by its creator immediately after insertion.
-- The groups SELECT policy only exposes groups to their members, so make the
-- creator a member in the same transaction as the group INSERT.

grant select, insert on public.groups to authenticated;
grant select, insert on public.group_members to authenticated;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

drop policy if exists groups_insert_creator on public.groups;
create policy groups_insert_creator
on public.groups
for insert
to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists group_members_insert_self on public.group_members;
create policy group_members_insert_self
on public.group_members
for insert
to authenticated
with check (user_id = (select auth.uid()));

create or replace function public.add_group_creator_membership()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.group_members (group_id, user_id)
  values (new.id, new.created_by)
  on conflict (group_id, user_id) do nothing;
  return new;
end;
$$;

revoke all on function public.add_group_creator_membership() from public, anon, authenticated;

drop trigger if exists groups_add_creator_membership on public.groups;
create trigger groups_add_creator_membership
after insert on public.groups
for each row execute function public.add_group_creator_membership();
