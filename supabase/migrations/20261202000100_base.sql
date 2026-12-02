-- =============================================================================
-- 01 · Base: extensiones, esquema privado y tipos
-- =============================================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Esquema para funciones internas. PostgREST no lo expone, así que nada de
-- aquí se puede llamar como RPC desde el cliente.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tipos cerrados del dominio ---------------------------------------------------
create type public.rol_usuario     as enum ('admin', 'dependiente', 'equipo');
create type public.unidad_venta    as enum ('unidad', 'libra');
create type public.tipo_movimiento as enum ('entrada', 'venta', 'salida', 'reversion_venta', 'reversion_salida', 'ajuste');
create type public.estado_venta    as enum ('completada', 'anulada');
create type public.estado_salida   as enum ('registrada', 'anulada');
create type public.motivo_salida   as enum ('rotura', 'faltante', 'consumo_interno', 'muestra', 'otro');
create type public.estado_conteo   as enum ('abierto', 'confirmado', 'cancelado');
create type public.alcance_conteo  as enum ('todo', 'categoria');

-- Utilidades puras -------------------------------------------------------------

-- Texto en minúsculas y sin tildes, para comparar nombres ("Café" = "cafe").
create function private.normalizar(p_texto text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, btrim(p_texto)));
$$;

-- Hora oficial de la tienda.
create function private.zona_tienda()
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$ select 'America/Havana'::text; $$;

-- Fecha de hoy en la tienda.
create function private.hoy_tienda()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone private.zona_tienda())::date; $$;

revoke all on all functions in schema private from public;
