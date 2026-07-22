-- `INSERT ... RETURNING` is checked against the SELECT policy before the
-- AFTER INSERT membership trigger runs. Let the creator read that new row.

drop policy if exists groups_select_member on public.groups;

create policy groups_select_member
on public.groups
for select
to authenticated
using (
  created_by = (select auth.uid())
  or private.is_group_member(id)
);
