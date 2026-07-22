-- La aplicación solo puede unirse mediante código, mientras que el creador
-- conserva las acciones de administración del grupo.

revoke insert on public.group_members from authenticated;
drop policy if exists group_members_insert_self on public.group_members;

create or replace function public.join_group_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_code text := upper(btrim(p_code));
  v_group public.groups%rowtype;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Debes iniciar sesión para unirte a un grupo.';
  end if;

  if v_code is null or v_code !~ '^[A-Z0-9-]{4,12}$' then
    raise exception using errcode = '22023', message = 'El código de grupo no tiene un formato válido.';
  end if;

  select * into v_group
  from public.groups
  where groups.code = v_code;

  if not found then
    raise exception using errcode = 'P0002', message = 'No existe ningún grupo con ese código.';
  end if;

  insert into public.group_members (group_id, user_id)
  values (v_group.id, v_user_id)
  on conflict (group_id, user_id) do nothing;

  return jsonb_build_object(
    'id', v_group.id,
    'name', v_group.name,
    'code', v_group.code,
    'created_by', v_group.created_by,
    'created_at', v_group.created_at
  );
end;
$$;

create or replace function public.rename_group(p_group_id uuid, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_name text := btrim(p_name);
  v_group public.groups%rowtype;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Debes iniciar sesión para modificar el grupo.';
  end if;

  if v_name is null or char_length(v_name) not between 1 and 80 then
    raise exception using errcode = '22023', message = 'El nombre debe tener entre 1 y 80 caracteres.';
  end if;

  update public.groups
  set name = v_name
  where groups.id = p_group_id
    and groups.created_by = v_user_id
  returning * into v_group;

  if not found then
    raise exception using errcode = '42501', message = 'Solo la persona que creó el grupo puede cambiar su nombre.';
  end if;

  return jsonb_build_object(
    'id', v_group.id,
    'name', v_group.name,
    'code', v_group.code,
    'created_by', v_group.created_by,
    'created_at', v_group.created_at
  );
end;
$$;

create or replace function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_creator_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Debes iniciar sesión para administrar el grupo.';
  end if;

  select created_by into v_creator_id
  from public.groups
  where id = p_group_id;

  if v_creator_id is distinct from v_user_id then
    raise exception using errcode = '42501', message = 'Solo la persona que creó el grupo puede eliminar usuarios.';
  end if;

  if p_user_id = v_creator_id then
    raise exception using errcode = '22023', message = 'No puedes eliminar a la persona que creó el grupo.';
  end if;

  delete from public.group_members
  where group_id = p_group_id
    and user_id = p_user_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Ese usuario ya no pertenece al grupo.';
  end if;

  return true;
end;
$$;

revoke all on function public.join_group_by_code(text) from public, anon, authenticated;
revoke all on function public.rename_group(uuid, text) from public, anon, authenticated;
revoke all on function public.remove_group_member(uuid, uuid) from public, anon, authenticated;

grant execute on function public.join_group_by_code(text) to authenticated;
grant execute on function public.rename_group(uuid, text) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
