-- El creador puede cambiar solamente el nombre y expulsar a otros miembros.
-- No se exponen operaciones SECURITY DEFINER para estas dos acciones.

drop function if exists public.rename_group(uuid, text);
drop function if exists public.remove_group_member(uuid, uuid);

revoke update on public.groups from authenticated;
grant update (name) on public.groups to authenticated;

drop policy if exists groups_update_creator on public.groups;
create policy groups_update_creator
on public.groups
for update
to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

drop policy if exists group_members_delete_group_creator on public.group_members;
create policy group_members_delete_group_creator
on public.group_members
for delete
to authenticated
using (
  user_id <> (select auth.uid())
  and exists (
    select 1
    from public.groups
    where groups.id = group_members.group_id
      and groups.created_by = (select auth.uid())
  )
);
