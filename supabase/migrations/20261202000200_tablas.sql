-- =============================================================================
-- 02 · Tablas, restricciones e índices
-- Convenciones: dinero numeric(12,2), costo numeric(12,4), cantidades
-- numeric(12,2) (enteras si el producto es por unidad), fechas timestamptz.
-- =============================================================================

-- Cuentas ----------------------------------------------------------------------

create table public.perfiles (
  id                  uuid primary key references auth.users (id) on delete restrict,
  usuario             text not null unique check (usuario ~ '^[a-z0-9._-]{3,30}$'),
  correo              text not null unique check (correo = lower(correo)),
  nombre              text not null check (char_length(btrim(nombre)) between 2 and 80),
  rol                 public.rol_usuario not null,
  activo              boolean not null default true,
  desactivado_en      timestamptz,
  version_contrasena  integer not null default 1 check (version_contrasena > 0),
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now(),
  constraint perfiles_desactivacion_coherente check (activo = (desactivado_en is null))
);
comment on table public.perfiles is 'Una fila por cuenta de Supabase Auth: admin, dependiente o equipo (tablet).';
create index perfiles_actualizado_idx on public.perfiles (actualizado_en);

create table public.equipos (
  id                     uuid primary key default gen_random_uuid(),
  nombre                 text not null check (char_length(btrim(nombre)) between 2 and 60),
  codigo                 text not null unique check (codigo ~ '^T[0-9]{1,3}$'),
  cuenta_id              uuid not null unique references public.perfiles (id) on delete restrict,
  activo                 boolean not null default true,
  ultima_sincronizacion  timestamptz,
  creado_en              timestamptz not null default now(),
  actualizado_en         timestamptz not null default now()
);
comment on table public.equipos is 'Tablets o laptops registradas por el admin. Solo ellas pueden usar el POS.';

create table public.configuracion (
  id                     boolean primary key default true check (id),
  nombre_tienda          text not null default 'Mi tienda' check (char_length(btrim(nombre_tienda)) between 2 and 60),
  logo_path              text,
  billetes_rapidos       integer[] not null default '{100,200,500,1000}'
                         check (cardinality(billetes_rapidos) between 1 and 8),
  dias_sin_movimiento    smallint not null default 30 check (dias_sin_movimiento between 1 and 365),
  dias_cobertura_alerta  smallint not null default 7  check (dias_cobertura_alerta between 1 and 90),
  dias_reposicion        smallint not null default 14 check (dias_reposicion between 1 and 90),
  limite_salidas_semana  numeric(12,2) not null default 2000 check (limite_salidas_semana >= 0),
  peso_maximo_aviso      numeric(6,2) not null default 20 check (peso_maximo_aviso > 0),
  actualizado_en         timestamptz not null default now()
);
comment on table public.configuracion is 'Ajustes de la tienda. Siempre hay una sola fila.';

-- Catálogo ---------------------------------------------------------------------

create table public.categorias (
  id                  uuid primary key default gen_random_uuid(),
  nombre              text not null check (char_length(btrim(nombre)) between 2 and 40),
  nombre_normalizado  text not null,
  orden               smallint not null default 0,
  activa              boolean not null default true,
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now()
);
create unique index categorias_nombre_unico on public.categorias (nombre_normalizado);
create index categorias_actualizado_idx on public.categorias (actualizado_en);

create table public.productos (
  id                    uuid primary key default gen_random_uuid(),
  nombre                text not null check (char_length(btrim(nombre)) between 2 and 80),
  nombre_normalizado    text not null,
  categoria_id          uuid not null references public.categorias (id) on delete restrict,
  descripcion           text check (char_length(descripcion) <= 200),
  codigo_interno        text check (char_length(codigo_interno) between 1 and 30),
  unidad_venta          public.unidad_venta not null,
  unidades_por_paquete  integer check (unidades_por_paquete between 2 and 10000),
  precio_venta          numeric(12,2) not null check (precio_venta > 0),
  costo_promedio        numeric(12,4) not null default 0 check (costo_promedio >= 0),
  stock_actual          numeric(12,2) not null default 0,
  stock_minimo          numeric(12,2) not null default 0 check (stock_minimo >= 0),
  foto_path             text,
  activo                boolean not null default true,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  constraint productos_paquete_solo_por_unidad
    check (unidades_por_paquete is null or unidad_venta = 'unidad'),
  constraint productos_enteros_si_por_unidad
    check (unidad_venta = 'libra' or (stock_actual = trunc(stock_actual) and stock_minimo = trunc(stock_minimo)))
);
comment on column public.productos.stock_actual is 'Copia rápida de la suma de movimientos. Solo la cambian las funciones RPC.';
create unique index productos_nombre_activo_unico on public.productos (nombre_normalizado) where activo;
create unique index productos_codigo_interno_unico on public.productos (codigo_interno) where codigo_interno is not null;
create index productos_categoria_idx  on public.productos (categoria_id);
create index productos_actualizado_idx on public.productos (actualizado_en);

create table public.historial_precios (
  id               bigint generated always as identity primary key,
  producto_id      uuid not null references public.productos (id) on delete restrict,
  precio_anterior  numeric(12,2) not null,
  precio_nuevo     numeric(12,2) not null,
  usuario_id       uuid references public.perfiles (id) on delete restrict,
  creado_en        timestamptz not null default now()
);
create index historial_precios_producto_idx on public.historial_precios (producto_id, creado_en desc);
create index historial_precios_usuario_idx  on public.historial_precios (usuario_id);

-- Ventas -----------------------------------------------------------------------

create table public.ventas (
  id                 uuid primary key,  -- lo genera el equipo: así una venta repetida no se duplica
  numero             text not null check (char_length(numero) between 3 and 30),
  vendedor_id        uuid not null references public.perfiles (id) on delete restrict,
  equipo_id          uuid not null references public.equipos (id) on delete restrict,
  total              numeric(12,2) not null check (total > 0),
  estado             public.estado_venta not null default 'completada',
  anulada_por        uuid references public.perfiles (id) on delete restrict,
  anulada_en         timestamptz,
  motivo_anulacion   text check (char_length(motivo_anulacion) between 3 and 300),
  requiere_revision  boolean not null default false,
  ocurrido_en        timestamptz not null,
  registrado_en      timestamptz not null default now(),
  constraint ventas_anulacion_coherente check (
    (estado = 'anulada') = (anulada_en is not null and anulada_por is not null and motivo_anulacion is not null)
  )
);
comment on column public.ventas.ocurrido_en is 'Hora del equipo al vender. Es la que cuenta para el día y las estadísticas.';
create index ventas_ocurrido_idx        on public.ventas (ocurrido_en desc);
create index ventas_vendedor_idx        on public.ventas (vendedor_id, ocurrido_en desc);
create index ventas_equipo_idx          on public.ventas (equipo_id, ocurrido_en desc);
create index ventas_anulada_por_idx     on public.ventas (anulada_por);
create index ventas_anulada_en_idx      on public.ventas (anulada_en) where anulada_en is not null;

create table public.venta_lineas (
  id               bigint generated always as identity primary key,
  venta_id         uuid not null references public.ventas (id) on delete restrict,
  producto_id      uuid not null references public.productos (id) on delete restrict,
  nombre_producto  text not null,
  unidad_venta     public.unidad_venta not null,
  cantidad         numeric(12,2) not null check (cantidad > 0),
  precio_unitario  numeric(12,2) not null check (precio_unitario > 0),
  costo_unitario   numeric(12,4) not null check (costo_unitario >= 0),
  subtotal         numeric(12,2) not null,
  constraint venta_lineas_subtotal_exacto check (subtotal = round(cantidad * precio_unitario, 2)),
  constraint venta_lineas_entera_si_por_unidad check (unidad_venta = 'libra' or cantidad = trunc(cantidad))
);
create index venta_lineas_venta_idx    on public.venta_lineas (venta_id);
create index venta_lineas_producto_idx on public.venta_lineas (producto_id);

create table public.notas_dia (
  fecha           date primary key,
  nota            text not null check (char_length(btrim(nota)) between 1 and 500),
  usuario_id      uuid not null references public.perfiles (id) on delete restrict,
  actualizado_en  timestamptz not null default now()
);
create index notas_dia_usuario_idx on public.notas_dia (usuario_id);

-- Abastecimiento ---------------------------------------------------------------

create table public.abastecimientos (
  id          uuid primary key default gen_random_uuid(),
  fecha       date not null,
  proveedor   text check (char_length(proveedor) between 1 and 80),
  nota        text check (char_length(nota) between 1 and 300),
  total       numeric(12,2) not null check (total > 0),
  usuario_id  uuid not null references public.perfiles (id) on delete restrict,
  creado_en   timestamptz not null default now()
);
create index abastecimientos_fecha_idx   on public.abastecimientos (fecha desc);
create index abastecimientos_usuario_idx on public.abastecimientos (usuario_id);

create table public.abastecimiento_lineas (
  id                       bigint generated always as identity primary key,
  abastecimiento_id        uuid not null references public.abastecimientos (id) on delete restrict,
  producto_id              uuid not null references public.productos (id) on delete restrict,
  cantidad                 numeric(12,2) not null check (cantidad > 0),   -- en la unidad de venta
  paquetes                 integer check (paquetes > 0),
  costo_paquete            numeric(12,2) check (costo_paquete > 0),
  costo_unitario           numeric(12,4) not null check (costo_unitario > 0),
  costo_promedio_anterior  numeric(12,4) not null,
  costo_promedio_nuevo     numeric(12,4) not null,
  subtotal                 numeric(12,2) not null check (subtotal > 0),
  constraint abastecimiento_lineas_paquete_coherente check ((paquetes is null) = (costo_paquete is null))
);
create index abastecimiento_lineas_abastecimiento_idx on public.abastecimiento_lineas (abastecimiento_id);
create index abastecimiento_lineas_producto_idx       on public.abastecimiento_lineas (producto_id);

-- Salidas ----------------------------------------------------------------------

create table public.salidas (
  id                uuid primary key,  -- lo genera quien la registra (equipo o panel)
  producto_id       uuid not null references public.productos (id) on delete restrict,
  cantidad          numeric(12,2) not null check (cantidad > 0),
  motivo            public.motivo_salida not null,
  nota              text check (char_length(nota) <= 300),
  costo_unitario    numeric(12,4) not null check (costo_unitario >= 0),
  usuario_id        uuid not null references public.perfiles (id) on delete restrict,
  equipo_id         uuid references public.equipos (id) on delete restrict,
  estado            public.estado_salida not null default 'registrada',
  anulada_por       uuid references public.perfiles (id) on delete restrict,
  anulada_en        timestamptz,
  motivo_anulacion  text check (char_length(motivo_anulacion) between 3 and 300),
  ocurrido_en       timestamptz not null,
  registrado_en     timestamptz not null default now(),
  constraint salidas_nota_si_otro check (motivo <> 'otro' or char_length(btrim(coalesce(nota, ''))) >= 3),
  constraint salidas_anulacion_coherente check (
    (estado = 'anulada') = (anulada_en is not null and anulada_por is not null and motivo_anulacion is not null)
  )
);
create index salidas_ocurrido_idx    on public.salidas (ocurrido_en desc);
create index salidas_producto_idx    on public.salidas (producto_id);
create index salidas_usuario_idx     on public.salidas (usuario_id, ocurrido_en desc);
create index salidas_equipo_idx      on public.salidas (equipo_id);
create index salidas_anulada_por_idx on public.salidas (anulada_por);

-- Conteo físico ----------------------------------------------------------------

create table public.conteos (
  id              uuid primary key default gen_random_uuid(),
  alcance         public.alcance_conteo not null,
  categoria_id    uuid references public.categorias (id) on delete restrict,
  estado          public.estado_conteo not null default 'abierto',
  creado_por      uuid not null references public.perfiles (id) on delete restrict,
  creado_en       timestamptz not null default now(),
  confirmado_en   timestamptz,
  actualizado_en  timestamptz not null default now(),
  constraint conteos_alcance_coherente check ((alcance = 'categoria') = (categoria_id is not null)),
  constraint conteos_confirmacion_coherente check ((estado = 'confirmado') = (confirmado_en is not null))
);
create unique index conteos_uno_abierto on public.conteos ((true)) where estado = 'abierto';
create index conteos_categoria_idx  on public.conteos (categoria_id);
create index conteos_creado_por_idx on public.conteos (creado_por);
create index conteos_creado_idx     on public.conteos (creado_en desc);

create table public.conteo_lineas (
  id                bigint generated always as identity primary key,
  conteo_id         uuid not null references public.conteos (id) on delete cascade,
  producto_id       uuid not null references public.productos (id) on delete restrict,
  cantidad_contada  numeric(12,2) check (cantidad_contada >= 0),
  stock_sistema     numeric(12,2),
  diferencia        numeric(12,2),
  costo_unitario    numeric(12,4),
  contado_en        timestamptz,
  constraint conteo_lineas_producto_unico unique (conteo_id, producto_id)
);
create index conteo_lineas_producto_idx on public.conteo_lineas (producto_id);

-- Kardex -----------------------------------------------------------------------

create table public.movimientos (
  id                bigint generated always as identity primary key,
  producto_id       uuid not null references public.productos (id) on delete restrict,
  tipo              public.tipo_movimiento not null,
  cantidad          numeric(12,2) not null check (cantidad <> 0),  -- positiva entra, negativa sale
  costo_unitario    numeric(12,4) not null check (costo_unitario >= 0),
  stock_resultante  numeric(12,2) not null,
  motivo            text check (char_length(motivo) <= 300),
  referencia_tipo   text not null check (referencia_tipo in ('venta', 'salida', 'abastecimiento', 'conteo', 'ajuste')),
  referencia_id     uuid,
  usuario_id        uuid not null references public.perfiles (id) on delete restrict,
  equipo_id         uuid references public.equipos (id) on delete restrict,
  ocurrido_en       timestamptz not null,
  registrado_en     timestamptz not null default now(),
  constraint movimientos_signo_coherente check (
    (tipo in ('entrada', 'reversion_venta', 'reversion_salida') and cantidad > 0)
    or (tipo in ('venta', 'salida') and cantidad < 0)
    or tipo = 'ajuste'
  )
);
comment on table public.movimientos is 'Kardex: cada unidad o libra que entra o sale. Nunca se edita ni se borra.';
create index movimientos_producto_idx   on public.movimientos (producto_id, ocurrido_en desc);
create index movimientos_usuario_idx    on public.movimientos (usuario_id);
create index movimientos_equipo_idx     on public.movimientos (equipo_id);
create index movimientos_referencia_idx on public.movimientos (referencia_tipo, referencia_id);

-- Seguridad y trazabilidad -----------------------------------------------------

create table public.auditoria (
  id           bigint generated always as identity primary key,
  usuario_id   uuid references public.perfiles (id) on delete restrict,
  tabla        text not null,
  accion       text not null check (accion in ('insert', 'update', 'delete')),
  registro_id  text,
  antes        jsonb,
  despues      jsonb,
  creado_en    timestamptz not null default now()
);
create index auditoria_creado_idx   on public.auditoria (creado_en desc);
create index auditoria_usuario_idx  on public.auditoria (usuario_id);
create index auditoria_registro_idx on public.auditoria (tabla, registro_id);

create table public.intentos_acceso (
  id         bigint generated always as identity primary key,
  correo     text not null,
  equipo_id  uuid not null references public.equipos (id) on delete restrict,
  exito      boolean not null,
  creado_en  timestamptz not null default now()
);
create index intentos_acceso_busqueda_idx on public.intentos_acceso (correo, equipo_id, creado_en desc);
create index intentos_acceso_equipo_idx   on public.intentos_acceso (equipo_id);

-- Fila única de configuración.
insert into public.configuracion default values;
