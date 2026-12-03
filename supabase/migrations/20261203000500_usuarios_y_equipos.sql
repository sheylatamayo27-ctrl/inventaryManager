-- =============================================================================
-- Fase 3 · Dependientes y tablets desde el panel (RF-36, RF-37, RF-42)
-- Todo pasa por funciones que solo puede llamar el admin. Las cuentas se
-- crean en SQL (private.crear_cuenta): no hace falta la clave secreta.
-- =============================================================================

create function private.validar_nombre_persona(p_nombre text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
begin
  if char_length(v_nombre) not between 2 and 80 then
    perform private.fallar('NOMBRE_INVALIDO', 'El nombre debe tener de 2 a 80 caracteres.');
  end if;
  return v_nombre;
end;
$$;

create function private.validar_contrasena_dependiente(p_contrasena text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if char_length(coalesce(p_contrasena, '')) not between 6 and 72 then
    perform private.fallar('CONTRASENA_CORTA', 'La contraseña debe tener al menos 6 caracteres.');
  end if;
end;
$$;

-- Solo se gestionan dependientes: el admin y las tablets tienen su propio camino.
create function private.dependiente_para_editar(p_id uuid)
returns public.perfiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perfil public.perfiles;
begin
  select * into v_perfil from public.perfiles where id = p_id and rol = 'dependiente' for update;
  if not found then
    perform private.fallar('DEPENDIENTE_NO_EXISTE');
  end if;
  return v_perfil;
end;
$$;

revoke all on function private.validar_nombre_persona(text) from public;
revoke all on function private.validar_contrasena_dependiente(text) from public;
revoke all on function private.dependiente_para_editar(uuid) from public;

-- RF-37 · Alta: nombre, usuario corto y contraseña. Por dentro, usuario@tienda.local.
create function public.crear_dependiente(p_nombre text, p_usuario text, p_contrasena text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre  text;
  v_usuario text := lower(btrim(coalesce(p_usuario, '')));
  v_id      uuid;
begin
  perform private.requerir_admin();
  v_nombre := private.validar_nombre_persona(p_nombre);
  if v_usuario !~ '^[a-z0-9._-]{3,30}$' then
    perform private.fallar('USUARIO_INVALIDO',
      'El usuario debe tener de 3 a 30 letras sin tildes, números, punto, guion o guion bajo.');
  end if;
  if v_usuario ~ '^equipo-' then
    perform private.fallar('USUARIO_RESERVADO');
  end if;
  if exists (select 1 from public.perfiles where usuario = v_usuario) then
    perform private.fallar('USUARIO_EN_USO');
  end if;
  perform private.validar_contrasena_dependiente(p_contrasena);

  v_id := private.crear_cuenta(v_usuario || '@tienda.local', p_contrasena, 'dependiente', v_usuario, v_nombre);
  return jsonb_build_object('id', v_id, 'usuario', v_usuario, 'nombre', v_nombre);
end;
$$;

create function public.renombrar_dependiente(p_id uuid, p_nombre text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text;
begin
  perform private.requerir_admin();
  perform private.dependiente_para_editar(p_id);
  v_nombre := private.validar_nombre_persona(p_nombre);
  update public.perfiles set nombre = v_nombre where id = p_id;
end;
$$;

-- Cambiar la contraseña sube version_contrasena (disparador de Auth): las
-- tablets borran la huella guardada y piden la nueva con conexión.
create function public.cambiar_contrasena_dependiente(p_id uuid, p_contrasena text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.requerir_admin();
  perform private.dependiente_para_editar(p_id);
  perform private.validar_contrasena_dependiente(p_contrasena);
  update auth.users
     set encrypted_password = extensions.crypt(p_contrasena, extensions.gen_salt('bf', 10)),
         updated_at = now()
   where id = p_id;
end;
$$;

-- RN-36 · Desactivar no borra: sus ventas siguen a su nombre y las hechas sin
-- conexión antes de la baja se aceptan. Las tablets cierran su sesión al sincronizar.
create function public.cambiar_estado_dependiente(p_id uuid, p_activo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.requerir_admin();
  perform private.dependiente_para_editar(p_id);
  update public.perfiles
     set activo = p_activo,
         desactivado_en = case when p_activo then null else coalesce(desactivado_en, now()) end
   where id = p_id;
end;
$$;

-- RF-42 · Dar de baja una tablet: deja de vender y de sincronizar al instante.
-- Se revocan sus sesiones para que no pueda renovarlas.
create function public.dar_de_baja_equipo(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cuenta uuid;
begin
  perform private.requerir_admin();
  update public.equipos set activo = false where id = p_id and activo returning cuenta_id into v_cuenta;
  if v_cuenta is null then
    perform private.fallar('EQUIPO_NO_EXISTE');
  end if;
  delete from auth.sessions where user_id = v_cuenta;
end;
$$;

revoke all on function public.crear_dependiente(text, text, text) from public, anon;
revoke all on function public.renombrar_dependiente(uuid, text) from public, anon;
revoke all on function public.cambiar_contrasena_dependiente(uuid, text) from public, anon;
revoke all on function public.cambiar_estado_dependiente(uuid, boolean) from public, anon;
revoke all on function public.dar_de_baja_equipo(uuid) from public, anon;
grant execute on function public.crear_dependiente(text, text, text) to authenticated;
grant execute on function public.renombrar_dependiente(uuid, text) to authenticated;
grant execute on function public.cambiar_contrasena_dependiente(uuid, text) to authenticated;
grant execute on function public.cambiar_estado_dependiente(uuid, boolean) to authenticated;
grant execute on function public.dar_de_baja_equipo(uuid) to authenticated;
