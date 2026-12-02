-- =============================================================================
-- 04 · Seguridad: identidad, RLS y privilegios
-- Regla general: el admin lee todo; las tablets (rol 'equipo') no leen tablas,
-- trabajan solo con funciones RPC; los dependientes no tienen sesión propia en
-- la base de datos, se identifican ante la tablet. Nada para el rol anónimo.
-- =============================================================================

-- Identidad de quien llama -----------------------------------------------------

create function private.rol_actual()
returns public.rol_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select rol from public.perfiles where id = auth.uid() and activo;
$$;

create function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.rol_actual() = 'admin', false);
$$;

-- Equipo activo asociado a la sesión actual, o null.
create function private.equipo_actual()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id
    from public.equipos e
    join public.perfiles p on p.id = e.cuenta_id
   where e.cuenta_id = auth.uid()
     and e.activo
     and p.activo;
$$;

create function private.requerir_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception using errcode = '42501', message = 'NO_AUTORIZADO';
  end if;
end;
$$;

create function private.requerir_equipo()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_equipo uuid := private.equipo_actual();
begin
  if v_equipo is null then
    raise exception using errcode = '42501', message = 'EQUIPO_NO_AUTORIZADO';
  end if;
  return v_equipo;
end;
$$;

revoke all on all functions in schema private from public;
grant execute on function private.es_admin() to authenticated;
grant execute on function private.equipo_actual() to authenticated;
grant execute on function private.rol_actual() to authenticated;

-- RLS en todas las tablas ------------------------------------------------------

alter table public.perfiles              enable row level security;
alter table public.equipos               enable row level security;
alter table public.configuracion         enable row level security;
alter table public.categorias            enable row level security;
alter table public.productos             enable row level security;
alter table public.historial_precios     enable row level security;
alter table public.ventas                enable row level security;
alter table public.venta_lineas          enable row level security;
alter table public.notas_dia             enable row level security;
alter table public.abastecimientos       enable row level security;
alter table public.abastecimiento_lineas enable row level security;
alter table public.salidas               enable row level security;
alter table public.conteos               enable row level security;
alter table public.conteo_lineas         enable row level security;
alter table public.movimientos           enable row level security;
alter table public.auditoria             enable row level security;
alter table public.intentos_acceso       enable row level security;

-- Privilegios: anon no toca nada; lo que solo escriben las funciones RPC
-- tampoco se puede escribir directamente con la sesión de un usuario.
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon, public;

alter default privileges for role postgres in schema public revoke all on tables    from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke all on functions from anon, public;

revoke insert, update, delete, truncate on
  public.perfiles, public.equipos, public.historial_precios, public.ventas, public.venta_lineas,
  public.abastecimientos, public.abastecimiento_lineas, public.salidas, public.movimientos,
  public.auditoria, public.intentos_acceso
from authenticated;
revoke insert, delete, truncate on public.configuracion from authenticated;
revoke truncate on public.categorias, public.productos, public.notas_dia, public.conteos, public.conteo_lineas from authenticated;

-- Políticas --------------------------------------------------------------------
-- (select …) hace que Postgres evalúe la función una vez por consulta, no por fila.

create policy "perfiles: cada uno ve el suyo y el admin ve todos"
  on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select private.es_admin()));

create policy "equipos: el equipo ve el suyo y el admin ve todos"
  on public.equipos for select to authenticated
  using (cuenta_id = (select auth.uid()) or (select private.es_admin()));

create policy "configuracion: lectura admin" on public.configuracion for select to authenticated
  using ((select private.es_admin()));
create policy "configuracion: edición admin" on public.configuracion for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));

create policy "categorias: lectura admin" on public.categorias for select to authenticated
  using ((select private.es_admin()));
create policy "categorias: alta admin" on public.categorias for insert to authenticated
  with check ((select private.es_admin()));
create policy "categorias: edición admin" on public.categorias for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));
create policy "categorias: baja admin" on public.categorias for delete to authenticated
  using ((select private.es_admin()));

create policy "productos: lectura admin" on public.productos for select to authenticated
  using ((select private.es_admin()));
create policy "productos: alta admin" on public.productos for insert to authenticated
  with check ((select private.es_admin()));
create policy "productos: edición admin" on public.productos for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));
create policy "productos: baja admin" on public.productos for delete to authenticated
  using ((select private.es_admin()));

-- stock_actual y costo_promedio solo los cambian las funciones RPC (RN-06):
-- el admin solo puede escribir las columnas del catálogo.
revoke insert, update on public.productos from authenticated;
grant insert (nombre, categoria_id, descripcion, codigo_interno, unidad_venta, unidades_por_paquete,
              precio_venta, stock_minimo, foto_path, activo)
  on public.productos to authenticated;
grant update (nombre, categoria_id, descripcion, codigo_interno, unidad_venta, unidades_por_paquete,
              precio_venta, stock_minimo, foto_path, activo)
  on public.productos to authenticated;

create policy "historial_precios: lectura admin" on public.historial_precios for select to authenticated
  using ((select private.es_admin()));
create policy "ventas: lectura admin" on public.ventas for select to authenticated
  using ((select private.es_admin()));
create policy "venta_lineas: lectura admin" on public.venta_lineas for select to authenticated
  using ((select private.es_admin()));
create policy "abastecimientos: lectura admin" on public.abastecimientos for select to authenticated
  using ((select private.es_admin()));
create policy "abastecimiento_lineas: lectura admin" on public.abastecimiento_lineas for select to authenticated
  using ((select private.es_admin()));
create policy "salidas: lectura admin" on public.salidas for select to authenticated
  using ((select private.es_admin()));
create policy "movimientos: lectura admin" on public.movimientos for select to authenticated
  using ((select private.es_admin()));
create policy "auditoria: lectura admin" on public.auditoria for select to authenticated
  using ((select private.es_admin()));
create policy "intentos_acceso: lectura admin" on public.intentos_acceso for select to authenticated
  using ((select private.es_admin()));

create policy "notas_dia: lectura admin" on public.notas_dia for select to authenticated
  using ((select private.es_admin()));
create policy "notas_dia: alta admin" on public.notas_dia for insert to authenticated
  with check ((select private.es_admin()) and usuario_id = (select auth.uid()));
create policy "notas_dia: edición admin" on public.notas_dia for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()) and usuario_id = (select auth.uid()));
revoke delete on public.notas_dia from authenticated;

-- Conteos: se crean y confirman con RPC; el admin solo puede cancelarlos.
create policy "conteos: lectura admin" on public.conteos for select to authenticated
  using ((select private.es_admin()));
create policy "conteos: cancelar admin" on public.conteos for update to authenticated
  using ((select private.es_admin()) and estado = 'abierto')
  with check ((select private.es_admin()) and estado = 'cancelado');
revoke insert, update, delete on public.conteos from authenticated;
grant update (estado) on public.conteos to authenticated;

-- Líneas de conteo: el admin escribe lo contado mientras el conteo está abierto.
create policy "conteo_lineas: lectura admin" on public.conteo_lineas for select to authenticated
  using ((select private.es_admin()));
create policy "conteo_lineas: anotar admin" on public.conteo_lineas for update to authenticated
  using (
    (select private.es_admin())
    and exists (select 1 from public.conteos c where c.id = conteo_id and c.estado = 'abierto')
  )
  with check (
    (select private.es_admin())
    and exists (select 1 from public.conteos c where c.id = conteo_id and c.estado = 'abierto')
  );
revoke insert, delete on public.conteo_lineas from authenticated;
revoke update on public.conteo_lineas from authenticated;
grant update (cantidad_contada, contado_en) on public.conteo_lineas to authenticated;
