-- =============================================================================
-- Fase 2 · Registro de tablets (flujo F1, sección 11.1)
-- El admin registra la tablet desde la propia tablet. Su cuenta técnica (rol
-- 'equipo') se crea aquí, en SQL, con la contraseña aleatoria que genera la
-- tablet: así no hace falta la clave secreta de Supabase en ningún servidor.
-- =============================================================================

-- Crea una cuenta de Supabase Auth ya confirmada, con su identidad de correo.
-- El disparador crear_perfil_al_registrar crea el perfil a partir del rol.
create function private.crear_cuenta(
  p_correo     text,
  p_contrasena text,
  p_rol        public.rol_usuario,
  p_usuario    text,
  p_nombre     text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id     uuid := gen_random_uuid();
  v_correo text := lower(btrim(p_correo));
begin
  if exists (select 1 from auth.users where lower(email) = v_correo) then
    perform private.fallar('CORREO_EN_USO');
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, reauthentication_token, phone_change, phone_change_token,
    is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_correo,
    extensions.crypt(p_contrasena, extensions.gen_salt('bf', 10)), now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'rol', p_rol, 'usuario', p_usuario),
    jsonb_build_object('nombre', p_nombre), now(), now(),
    '', '', '', '', '', '', '', '', false, false
  );

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    v_id::text, v_id,
    jsonb_build_object('sub', v_id::text, 'email', v_correo, 'email_verified', true),
    'email', now(), now(), now()
  );

  return v_id;
end;
$$;

revoke all on function private.crear_cuenta(text, text, public.rol_usuario, text, text) from public;

-- RF-42 / F1 · Registra la tablet desde la que llama el admin. Devuelve el
-- código (T1, T2…) y el correo técnico con el que la tablet inicia sesión.
create function public.registrar_equipo(p_nombre text, p_contrasena text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
  v_numero integer;
  v_codigo text;
  v_correo text;
  v_cuenta uuid;
  v_id     uuid;
begin
  perform private.requerir_admin();

  if char_length(v_nombre) not between 2 and 60 then
    perform private.fallar('NOMBRE_EQUIPO_INVALIDO', 'El nombre del equipo debe tener de 2 a 60 caracteres.');
  end if;
  if char_length(coalesce(p_contrasena, '')) < 24 then
    perform private.fallar('CONTRASENA_EQUIPO_DEBIL');
  end if;

  -- Un registro a la vez, para que dos tablets no reciban el mismo código.
  lock table public.equipos in share row exclusive mode;
  select coalesce(max(substr(codigo, 2)::integer), 0) + 1 into v_numero from public.equipos;
  if v_numero > 999 then
    perform private.fallar('DEMASIADOS_EQUIPOS');
  end if;
  v_codigo := 'T' || v_numero;
  v_correo := 'equipo-' || lower(v_codigo) || '@tienda.local';

  v_cuenta := private.crear_cuenta(v_correo, p_contrasena, 'equipo', 'equipo-' || lower(v_codigo), v_nombre);

  insert into public.equipos (nombre, codigo, cuenta_id)
  values (v_nombre, v_codigo, v_cuenta)
  returning id into v_id;

  return jsonb_build_object('id', v_id, 'codigo', v_codigo, 'nombre', v_nombre, 'correo', v_correo);
end;
$$;

revoke all on function public.registrar_equipo(text, text) from public, anon;
grant execute on function public.registrar_equipo(text, text) to authenticated;
