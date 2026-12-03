import "server-only"

import { crearClienteServidor } from "@/lib/supabase/server"
import type { Enum, Tabla } from "@/lib/supabase/database.types"

/**
 * Lecturas del catálogo para el panel. Se hacen con la sesión del admin, así
 * que RLS decide qué se ve. Un error de lectura se propaga a error.tsx.
 */

function sinError<T>(resultado: { data: T | null; error: { message: string } | null }, contexto: string): T {
  if (resultado.error) throw new Error(`${contexto}: ${resultado.error.message}`)
  return resultado.data as T
}

// Categorías -------------------------------------------------------------------

export type Categoria = Pick<Tabla<"categorias">, "id" | "nombre" | "orden" | "activa">

export async function listarCategorias(): Promise<Categoria[]> {
  const supabase = await crearClienteServidor()
  return sinError(
    await supabase.from("categorias").select("id, nombre, orden, activa").order("orden").order("nombre"),
    "categorias",
  )
}

// Productos --------------------------------------------------------------------

export type ProductoResumen = Pick<
  Tabla<"productos">,
  | "id"
  | "nombre"
  | "categoria_id"
  | "unidad_venta"
  | "unidades_por_paquete"
  | "precio_venta"
  | "costo_promedio"
  | "stock_actual"
  | "stock_minimo"
  | "foto_path"
  | "activo"
  | "codigo_interno"
>

const COLUMNAS_RESUMEN =
  "id, nombre, categoria_id, unidad_venta, unidades_por_paquete, precio_venta, costo_promedio, stock_actual, stock_minimo, foto_path, activo, codigo_interno"

/** Todos los productos (la tienda tiene cientos, no miles): se filtran en pantalla al instante. */
export async function listarProductos(): Promise<ProductoResumen[]> {
  const supabase = await crearClienteServidor()
  return sinError(await supabase.from("productos").select(COLUMNAS_RESUMEN).order("nombre"), "productos")
}

export type Producto = Tabla<"productos">

export async function obtenerProducto(id: string): Promise<Producto | null> {
  const supabase = await crearClienteServidor()
  return sinError<Producto | null>(await supabase.from("productos").select("*").eq("id", id).maybeSingle(), "producto")
}

// Personas (para mostrar quién hizo cada cosa) -----------------------------------

export async function nombresDePersonas(): Promise<Map<string, string>> {
  const supabase = await crearClienteServidor()
  const filas = sinError(await supabase.from("perfiles").select("id, nombre"), "perfiles")
  return new Map(filas.map((fila) => [fila.id, fila.nombre]))
}

// Historial de un producto -----------------------------------------------------

export type CambioPrecio = Pick<Tabla<"historial_precios">, "id" | "precio_anterior" | "precio_nuevo" | "creado_en"> & {
  usuario: string
}

export async function historialDePrecios(productoId: string): Promise<CambioPrecio[]> {
  const supabase = await crearClienteServidor()
  const [filas, personas] = await Promise.all([
    supabase
      .from("historial_precios")
      .select("id, precio_anterior, precio_nuevo, creado_en, usuario_id")
      .eq("producto_id", productoId)
      .order("creado_en", { ascending: false })
      .limit(50),
    nombresDePersonas(),
  ])
  return sinError(filas, "historial_precios").map(({ usuario_id, ...cambio }) => ({
    ...cambio,
    usuario: (usuario_id && personas.get(usuario_id)) || "Sistema",
  }))
}

export type FiltroKardex = { tipo?: Enum<"tipo_movimiento">; desde?: string; hasta?: string }

export type MovimientoKardex = Pick<
  Tabla<"movimientos">,
  "id" | "tipo" | "cantidad" | "costo_unitario" | "stock_resultante" | "motivo" | "referencia_tipo" | "referencia_id" | "ocurrido_en"
> & { usuario: string }

export const LIMITE_KARDEX = 500

/** RF-34 · Movimientos de un producto, del más reciente al más antiguo. */
export async function kardexDeProducto(productoId: string, filtro: FiltroKardex = {}): Promise<MovimientoKardex[]> {
  const supabase = await crearClienteServidor()
  let consulta = supabase
    .from("movimientos")
    .select("id, tipo, cantidad, costo_unitario, stock_resultante, motivo, referencia_tipo, referencia_id, ocurrido_en, usuario_id")
    .eq("producto_id", productoId)
    .order("ocurrido_en", { ascending: false })
    .order("id", { ascending: false })
    .limit(LIMITE_KARDEX)

  if (filtro.tipo) consulta = consulta.eq("tipo", filtro.tipo)
  if (filtro.desde) consulta = consulta.gte("ocurrido_en", filtro.desde)
  if (filtro.hasta) consulta = consulta.lt("ocurrido_en", filtro.hasta)

  const [filas, personas] = await Promise.all([consulta, nombresDePersonas()])
  return sinError(filas, "movimientos").map(({ usuario_id, ...movimiento }) => ({
    ...movimiento,
    usuario: personas.get(usuario_id) ?? "Desconocido",
  }))
}

// Abastecimientos --------------------------------------------------------------

export type AbastecimientoResumen = Pick<
  Tabla<"abastecimientos">,
  "id" | "fecha" | "proveedor" | "nota" | "total" | "creado_en"
> & { usuario: string; lineas: number }

export type FiltroAbastecimientos = { desde?: string; hasta?: string; proveedor?: string }

export async function listarAbastecimientos(filtro: FiltroAbastecimientos = {}): Promise<AbastecimientoResumen[]> {
  const supabase = await crearClienteServidor()
  let consulta = supabase
    .from("abastecimientos")
    .select("id, fecha, proveedor, nota, total, creado_en, usuario_id")
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false })
    .limit(300)

  if (filtro.desde) consulta = consulta.gte("fecha", filtro.desde)
  if (filtro.hasta) consulta = consulta.lte("fecha", filtro.hasta)
  if (filtro.proveedor) consulta = consulta.ilike("proveedor", `%${filtro.proveedor}%`)

  const abastecimientos = sinError(await consulta, "abastecimientos")
  const ids = abastecimientos.map((a) => a.id)

  const [lineas, personas] = await Promise.all([
    ids.length
      ? supabase.from("abastecimiento_lineas").select("abastecimiento_id").in("abastecimiento_id", ids)
      : Promise.resolve({ data: [], error: null }),
    nombresDePersonas(),
  ])
  const conteo = new Map<string, number>()
  for (const linea of sinError(lineas, "abastecimiento_lineas")) {
    conteo.set(linea.abastecimiento_id, (conteo.get(linea.abastecimiento_id) ?? 0) + 1)
  }

  return abastecimientos.map(({ usuario_id, ...abastecimiento }) => ({
    ...abastecimiento,
    usuario: personas.get(usuario_id) ?? "Desconocido",
    lineas: conteo.get(abastecimiento.id) ?? 0,
  }))
}

export type LineaDeAbastecimiento = Tabla<"abastecimiento_lineas"> & {
  producto: Pick<Tabla<"productos">, "nombre" | "unidad_venta" | "foto_path">
}

export type AbastecimientoCompleto = Tabla<"abastecimientos"> & {
  usuario: string
  lineas: LineaDeAbastecimiento[]
}

export async function obtenerAbastecimiento(id: string): Promise<AbastecimientoCompleto | null> {
  const supabase = await crearClienteServidor()
  const abastecimiento = sinError<Tabla<"abastecimientos"> | null>(
    await supabase.from("abastecimientos").select("*").eq("id", id).maybeSingle(),
    "abastecimiento",
  )
  if (!abastecimiento) return null

  const lineas = sinError(
    await supabase.from("abastecimiento_lineas").select("*").eq("abastecimiento_id", id).order("id"),
    "abastecimiento_lineas",
  )
  const [productos, personas] = await Promise.all([
    supabase
      .from("productos")
      .select("id, nombre, unidad_venta, foto_path")
      .in(
        "id",
        lineas.map((l) => l.producto_id),
      ),
    nombresDePersonas(),
  ])
  const porId = new Map(sinError(productos, "productos").map((p) => [p.id, p]))

  return {
    ...abastecimiento,
    usuario: personas.get(abastecimiento.usuario_id) ?? "Desconocido",
    lineas: lineas.map((linea) => ({
      ...linea,
      producto: porId.get(linea.producto_id) ?? { nombre: "Producto eliminado", unidad_venta: "unidad", foto_path: null },
    })),
  }
}

/** RF-26 · Proveedores ya usados, para autocompletar. */
export async function proveedoresUsados(): Promise<string[]> {
  const supabase = await crearClienteServidor()
  const filas = sinError(
    await supabase
      .from("abastecimientos")
      .select("proveedor")
      .not("proveedor", "is", null)
      .order("creado_en", { ascending: false })
      .limit(500),
    "proveedores",
  )
  return [...new Set(filas.map((f) => f.proveedor as string))].sort((a, b) => a.localeCompare(b, "es"))
}
