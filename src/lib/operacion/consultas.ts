import "server-only"

import { fechaTienda, inicioDelDiaEnTienda, restarDias } from "@/lib/formato"
import type { Enum, Tabla } from "@/lib/supabase/database.types"
import { sinError } from "@/lib/supabase/resultado"
import { crearClienteServidor } from "@/lib/supabase/server"

/**
 * Lecturas de la operación diaria para el panel: ventas, salidas, conteos,
 * dependientes, tablets, configuración y auditoría. Siempre con la sesión del
 * admin, así que RLS decide qué se ve.
 */

export type Persona = { id: string; nombre: string; usuario: string; rol: Enum<"rol_usuario">; activo: boolean }

export async function listarPersonas(): Promise<Persona[]> {
  const supabase = await crearClienteServidor()
  return sinError(
    await supabase.from("perfiles").select("id, nombre, usuario, rol, activo").order("nombre"),
    "perfiles",
  )
}

export type EquipoResumen = Pick<Tabla<"equipos">, "id" | "nombre" | "codigo" | "activo" | "ultima_sincronizacion" | "creado_en"> & {
  /** Activa y sin sincronizar en las últimas 24 horas: puede tener ventas sin subir. */
  atrasada: boolean
}

export async function listarEquipos(): Promise<EquipoResumen[]> {
  const supabase = await crearClienteServidor()
  const equipos = sinError(
    await supabase
      .from("equipos")
      .select("id, nombre, codigo, activo, ultima_sincronizacion, creado_en")
      .order("activo", { ascending: false })
      .order("codigo"),
    "equipos",
  )
  const hace24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  return equipos.map((e) => ({ ...e, atrasada: e.activo && (!e.ultima_sincronizacion || e.ultima_sincronizacion < hace24h) }))
}

/** Rango [desde, hasta) en instantes, a partir de días de la tienda (ambos incluidos). */
function rangoDeDias(desde?: string, hasta?: string) {
  return {
    desde: desde ? inicioDelDiaEnTienda(desde) : undefined,
    hasta: hasta ? inicioDelDiaEnTienda(restarDias(hasta, -1)) : undefined,
  }
}

// Ventas ------------------------------------------------------------------------

export type FiltroVentas = {
  desde?: string
  hasta?: string
  vendedor?: string
  equipo?: string
  estado?: Enum<"estado_venta">
}

export type VentaResumen = Pick<
  Tabla<"ventas">,
  "id" | "numero" | "total" | "estado" | "ocurrido_en" | "registrado_en" | "requiere_revision" | "vendedor_id" | "equipo_id"
>

export const LIMITE_VENTAS = 500

/** RF-43 · Ventas con filtros, de la más reciente a la más antigua. */
export async function listarVentas(filtro: FiltroVentas): Promise<VentaResumen[]> {
  const supabase = await crearClienteServidor()
  const rango = rangoDeDias(filtro.desde, filtro.hasta)
  let consulta = supabase
    .from("ventas")
    .select("id, numero, total, estado, ocurrido_en, registrado_en, requiere_revision, vendedor_id, equipo_id")
    .order("ocurrido_en", { ascending: false })
    .limit(LIMITE_VENTAS)
  if (rango.desde) consulta = consulta.gte("ocurrido_en", rango.desde)
  if (rango.hasta) consulta = consulta.lt("ocurrido_en", rango.hasta)
  if (filtro.vendedor) consulta = consulta.eq("vendedor_id", filtro.vendedor)
  if (filtro.equipo) consulta = consulta.eq("equipo_id", filtro.equipo)
  if (filtro.estado) consulta = consulta.eq("estado", filtro.estado)
  return sinError(await consulta, "ventas")
}

export type VentaCompleta = Tabla<"ventas"> & { lineas: Tabla<"venta_lineas">[] }

export async function obtenerVenta(id: string): Promise<VentaCompleta | null> {
  const supabase = await crearClienteServidor()
  const [venta, lineas] = await Promise.all([
    supabase.from("ventas").select("*").eq("id", id).maybeSingle(),
    supabase.from("venta_lineas").select("*").eq("venta_id", id).order("id"),
  ])
  const datos = sinError<Tabla<"ventas"> | null>(venta, "venta")
  if (!datos) return null
  return { ...datos, lineas: sinError(lineas, "venta_lineas") }
}

// Salidas -----------------------------------------------------------------------

export type FiltroSalidas = {
  desde?: string
  hasta?: string
  usuario?: string
  motivo?: Enum<"motivo_salida">
  estado?: Enum<"estado_salida">
}

export type SalidaResumen = Tabla<"salidas"> & { producto: { nombre: string; unidad_venta: Enum<"unidad_venta"> } }

export async function listarSalidas(filtro: FiltroSalidas): Promise<SalidaResumen[]> {
  const supabase = await crearClienteServidor()
  const rango = rangoDeDias(filtro.desde, filtro.hasta)
  let consulta = supabase.from("salidas").select("*").order("ocurrido_en", { ascending: false }).limit(500)
  if (rango.desde) consulta = consulta.gte("ocurrido_en", rango.desde)
  if (rango.hasta) consulta = consulta.lt("ocurrido_en", rango.hasta)
  if (filtro.usuario) consulta = consulta.eq("usuario_id", filtro.usuario)
  if (filtro.motivo) consulta = consulta.eq("motivo", filtro.motivo)
  if (filtro.estado) consulta = consulta.eq("estado", filtro.estado)
  const salidas = sinError(await consulta, "salidas")

  const ids = [...new Set(salidas.map((s) => s.producto_id))]
  const productos = ids.length
    ? sinError(await supabase.from("productos").select("id, nombre, unidad_venta").in("id", ids), "productos")
    : []
  const porId = new Map(productos.map((p) => [p.id, p]))
  return salidas.map((s) => ({
    ...s,
    producto: porId.get(s.producto_id) ?? { nombre: "Producto eliminado", unidad_venta: "unidad" as const },
  }))
}

// Resumen del día ---------------------------------------------------------------

export async function salidasDelDia(fecha: string) {
  const supabase = await crearClienteServidor()
  const rango = rangoDeDias(fecha, fecha)
  const salidas = sinError(
    await supabase
      .from("salidas")
      .select("cantidad, costo_unitario, estado")
      .gte("ocurrido_en", rango.desde!)
      .lt("ocurrido_en", rango.hasta!),
    "salidas",
  )
  const registradas = salidas.filter((s) => s.estado === "registrada")
  return {
    cantidad: registradas.length,
    valor: Math.round(registradas.reduce((suma, s) => suma + s.cantidad * s.costo_unitario, 0) * 100) / 100,
  }
}

// Conteos -----------------------------------------------------------------------

export type ConteoResumen = Tabla<"conteos"> & { lineas: number; contadas: number }

export async function listarConteos(): Promise<ConteoResumen[]> {
  const supabase = await crearClienteServidor()
  const conteos = sinError(await supabase.from("conteos").select("*").order("creado_en", { ascending: false }).limit(100), "conteos")
  const ids = conteos.map((c) => c.id)
  const lineas = ids.length
    ? sinError(await supabase.from("conteo_lineas").select("conteo_id, cantidad_contada").in("conteo_id", ids), "conteo_lineas")
    : []
  return conteos.map((c) => {
    const propias = lineas.filter((l) => l.conteo_id === c.id)
    return { ...c, lineas: propias.length, contadas: propias.filter((l) => l.cantidad_contada !== null).length }
  })
}

export type LineaConteo = Tabla<"conteo_lineas"> & {
  producto: Pick<Tabla<"productos">, "nombre" | "unidad_venta" | "stock_actual" | "costo_promedio" | "foto_path" | "categoria_id">
}

export type ConteoCompleto = Tabla<"conteos"> & { lineas: LineaConteo[] }

export async function obtenerConteo(id: string): Promise<ConteoCompleto | null> {
  const supabase = await crearClienteServidor()
  const conteo = sinError<Tabla<"conteos"> | null>(await supabase.from("conteos").select("*").eq("id", id).maybeSingle(), "conteo")
  if (!conteo) return null
  const lineas = sinError(await supabase.from("conteo_lineas").select("*").eq("conteo_id", id), "conteo_lineas")
  const productos = lineas.length
    ? sinError(
        await supabase
          .from("productos")
          .select("id, nombre, unidad_venta, stock_actual, costo_promedio, foto_path, categoria_id")
          .in(
            "id",
            lineas.map((l) => l.producto_id),
          ),
        "productos",
      )
    : []
  const porId = new Map(productos.map((p) => [p.id, p]))
  return {
    ...conteo,
    lineas: lineas
      .map((l) => ({ ...l, producto: porId.get(l.producto_id)! }))
      .filter((l) => l.producto)
      .sort((a, b) => a.producto.nombre.localeCompare(b.producto.nombre, "es")),
  }
}

// Dependientes --------------------------------------------------------------------

export type Dependiente = Pick<
  Tabla<"perfiles">,
  "id" | "nombre" | "usuario" | "activo" | "desactivado_en" | "creado_en" | "version_contrasena"
> & { ultimo_acceso: string | null; ventas_mes: number; importe_mes: number }

/** RF-36 · Dependientes con estado, último acceso en una tablet y ventas del mes. */
export async function listarDependientes(): Promise<Dependiente[]> {
  const supabase = await crearClienteServidor()
  const inicioMes = `${fechaTienda(new Date()).slice(0, 8)}01`
  const perfiles = sinError(
    await supabase
      .from("perfiles")
      .select("id, nombre, usuario, correo, activo, desactivado_en, creado_en, version_contrasena")
      .eq("rol", "dependiente")
      .order("activo", { ascending: false })
      .order("nombre"),
    "perfiles",
  )
  if (perfiles.length === 0) return []

  const [accesos, ventas] = await Promise.all([
    supabase
      .from("intentos_acceso")
      .select("correo, creado_en")
      .eq("exito", true)
      .in(
        "correo",
        perfiles.map((p) => p.correo),
      )
      .order("creado_en", { ascending: false })
      .limit(1000),
    supabase
      .from("ventas")
      .select("vendedor_id, total")
      .eq("estado", "completada")
      .gte("ocurrido_en", inicioDelDiaEnTienda(inicioMes))
      .in(
        "vendedor_id",
        perfiles.map((p) => p.id),
      ),
  ])
  const ultimo = new Map<string, string>()
  for (const acceso of sinError(accesos, "intentos_acceso")) if (!ultimo.has(acceso.correo)) ultimo.set(acceso.correo, acceso.creado_en)
  const listaVentas = sinError(ventas, "ventas")

  return perfiles.map(({ correo, ...p }) => {
    const propias = listaVentas.filter((v) => v.vendedor_id === p.id)
    return {
      ...p,
      ultimo_acceso: ultimo.get(correo) ?? null,
      ventas_mes: propias.length,
      importe_mes: Math.round(propias.reduce((suma, v) => suma + v.total, 0) * 100) / 100,
    }
  })
}

// Configuración -------------------------------------------------------------------

export type Configuracion = Tabla<"configuracion">

export async function obtenerConfiguracion(): Promise<Configuracion> {
  const supabase = await crearClienteServidor()
  return sinError(await supabase.from("configuracion").select("*").single(), "configuracion")
}

// Auditoría -----------------------------------------------------------------------

export type FiltroAuditoria = { desde?: string; hasta?: string; usuario?: string; tabla?: string }
export type EntradaAuditoria = Tabla<"auditoria">

export async function listarAuditoria(filtro: FiltroAuditoria): Promise<EntradaAuditoria[]> {
  const supabase = await crearClienteServidor()
  const rango = rangoDeDias(filtro.desde, filtro.hasta)
  let consulta = supabase.from("auditoria").select("*").order("creado_en", { ascending: false }).limit(300)
  if (rango.desde) consulta = consulta.gte("creado_en", rango.desde)
  if (rango.hasta) consulta = consulta.lt("creado_en", rango.hasta)
  if (filtro.usuario) consulta = consulta.eq("usuario_id", filtro.usuario)
  if (filtro.tabla) consulta = consulta.eq("tabla", filtro.tabla)
  return sinError(await consulta, "auditoria")
}

// Alertas del inicio (RF-39) ------------------------------------------------------

export type Alertas = {
  stockBajo: number
  stockNegativo: number
  equiposSinSincronizar: { codigo: string; nombre: string; ultima: string | null }[]
  salidasHoy: { cantidad: number; valor: number }
  ganancia: number | null
  limiteSalidas: { nombre: string; valor: number }[]
}

export async function obtenerAlertas(hoy: string): Promise<Alertas> {
  const supabase = await crearClienteServidor()
  const hace24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const rangoHoy = rangoDeDias(hoy, hoy)
  const inicioSemana = inicioDelDiaEnTienda(restarDias(hoy, 6))

  const [productos, equipos, configuracion, ventasHoy, salidasSemana, personas, salidasHoy] = await Promise.all([
    supabase.from("productos").select("stock_actual, stock_minimo").eq("activo", true),
    supabase.from("equipos").select("codigo, nombre, ultima_sincronizacion").eq("activo", true),
    supabase.from("configuracion").select("limite_salidas_semana").single(),
    supabase.from("ventas").select("id").eq("estado", "completada").gte("ocurrido_en", rangoHoy.desde!).lt("ocurrido_en", rangoHoy.hasta!),
    supabase.from("salidas").select("usuario_id, cantidad, costo_unitario").eq("estado", "registrada").gte("ocurrido_en", inicioSemana),
    supabase.from("perfiles").select("id, nombre"),
    salidasDelDia(hoy),
  ])

  const listaProductos = sinError(productos, "productos")
  const idsVentas = sinError(ventasHoy, "ventas").map((v) => v.id)
  let ganancia: number | null = null
  if (idsVentas.length) {
    const lineas = sinError(
      await supabase.from("venta_lineas").select("subtotal, cantidad, costo_unitario").in("venta_id", idsVentas),
      "venta_lineas",
    )
    ganancia = Math.round(lineas.reduce((suma, l) => suma + l.subtotal - l.cantidad * l.costo_unitario, 0) * 100) / 100
  }

  const limite = sinError(configuracion, "configuracion").limite_salidas_semana
  const nombres = new Map(sinError(personas, "perfiles").map((p) => [p.id, p.nombre]))
  const porUsuario = new Map<string, number>()
  for (const s of sinError(salidasSemana, "salidas")) {
    porUsuario.set(s.usuario_id, (porUsuario.get(s.usuario_id) ?? 0) + s.cantidad * s.costo_unitario)
  }

  return {
    stockBajo: listaProductos.filter((p) => p.stock_minimo > 0 && p.stock_actual >= 0 && p.stock_actual <= p.stock_minimo).length,
    stockNegativo: listaProductos.filter((p) => p.stock_actual < 0).length,
    equiposSinSincronizar: sinError(equipos, "equipos")
      .filter((e) => !e.ultima_sincronizacion || e.ultima_sincronizacion < hace24h)
      .map((e) => ({ codigo: e.codigo, nombre: e.nombre, ultima: e.ultima_sincronizacion })),
    salidasHoy,
    ganancia,
    limiteSalidas:
      limite > 0
        ? [...porUsuario]
            .filter(([, valor]) => valor > limite)
            .map(([id, valor]) => ({ nombre: nombres.get(id) ?? "Desconocido", valor: Math.round(valor * 100) / 100 }))
        : [],
  }
}

/**
 * RN-30 · Tablets que pueden tener ventas de ese día sin subir: en un día ya
 * cerrado, las que no sincronizan desde antes de que acabara; hoy, las que no
 * lo hacen desde hace más de 30 minutos (con internet sincronizan cada minuto).
 */
export function tabletsQuizaSinSubir<T extends { ultima_sincronizacion: string | null }>(equipos: T[], fecha: string, hoy: string): T[] {
  const limite =
    fecha < hoy ? inicioDelDiaEnTienda(restarDias(fecha, -1)) : new Date(Date.now() - 30 * 60 * 1000).toISOString()
  return equipos.filter((e) => !e.ultima_sincronizacion || e.ultima_sincronizacion < limite)
}
