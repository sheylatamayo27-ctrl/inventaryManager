"use server"

import { refresh } from "next/cache"
import type { z } from "zod"

import { obtenerAdmin } from "@/lib/auth/dal"
import { MENSAJE_ERROR_GENERICO, mensajeErrorBD } from "@/lib/errores-bd"
import { crearClienteServidor } from "@/lib/supabase/server"
import {
  esquemaAbastecimiento,
  esquemaCategoria,
  esquemaProducto,
  esquemaProductoNuevo,
  type EntradaAbastecimiento,
} from "./esquemas"
import { BUCKET_FOTOS, PESO_MAXIMO_FOTO } from "./fotos"

export type Resultado = { ok: true; id?: string } | { ok: false; error: string; campos?: Record<string, string> }

function fallo(error: string, campos?: Record<string, string>): Resultado {
  return { ok: false, error, campos }
}

/** Primer mensaje de cada campo inválido, para mostrarlo junto al campo. */
function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {}
  for (const problema of error.issues) {
    const ruta = problema.path.join(".")
    if (ruta && !campos[ruta]) campos[ruta] = problema.message
  }
  return campos
}

const MENSAJE_REVISAR = "Revisa los campos marcados."

// Fotos ------------------------------------------------------------------------

type ClienteSupabase = Awaited<ReturnType<typeof crearClienteServidor>>

async function subirFoto(supabase: ClienteSupabase, foto: File): Promise<string | Resultado> {
  if (foto.type !== "image/webp" || foto.size === 0 || foto.size > PESO_MAXIMO_FOTO) {
    return fallo("La foto no es válida. Elige otra imagen.")
  }
  const ruta = `${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage
    .from(BUCKET_FOTOS)
    .upload(ruta, foto, { contentType: "image/webp", cacheControl: "31536000", upsert: false })
  return error ? fallo("No se pudo subir la foto. Inténtalo de nuevo.") : ruta
}

async function borrarFoto(supabase: ClienteSupabase, ruta: string | null | undefined) {
  if (ruta) await supabase.storage.from(BUCKET_FOTOS).remove([ruta])
}

function leerFormulario(formulario: FormData) {
  const foto = formulario.get("foto")
  return {
    datos: JSON.parse(String(formulario.get("datos") ?? "{}")) as unknown,
    foto: foto instanceof File && foto.size > 0 ? foto : null,
    quitarFoto: formulario.get("quitar_foto") === "1",
  }
}

// Categorías -------------------------------------------------------------------

export async function crearCategoria(nombre: string): Promise<Resultado> {
  await obtenerAdmin()
  const datos = esquemaCategoria.safeParse({ nombre })
  if (!datos.success) return fallo(datos.error.issues[0].message)

  const supabase = await crearClienteServidor()
  const { data: ultima } = await supabase
    .from("categorias")
    .select("orden")
    .order("orden", { ascending: false })
    .limit(1)
    .maybeSingle()

  const { data, error } = await supabase
    .from("categorias")
    .insert({ nombre: datos.data.nombre, orden: (ultima?.orden ?? 0) + 1 })
    .select("id")
    .single()
  if (error) return fallo(mensajeErrorBD(error))

  refresh()
  return { ok: true, id: data.id }
}

export async function renombrarCategoria(id: string, nombre: string): Promise<Resultado> {
  await obtenerAdmin()
  const datos = esquemaCategoria.safeParse({ nombre })
  if (!datos.success) return fallo(datos.error.issues[0].message)

  const supabase = await crearClienteServidor()
  const { error } = await supabase.from("categorias").update({ nombre: datos.data.nombre }).eq("id", id)
  if (error) return fallo(mensajeErrorBD(error))

  refresh()
  return { ok: true }
}

export async function cambiarEstadoCategoria(id: string, activa: boolean): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from("categorias").update({ activa }).eq("id", id)
  if (error) return fallo(mensajeErrorBD(error))

  refresh()
  return { ok: true }
}

/**
 * RF-24 · Borra una categoría. La base lo impide si tiene productos (activos o
 * no) o si se usó en un conteo; en ese caso el mensaje propone desactivarla. La
 * tablet la quita en su próxima descarga (`categorias_borradas`).
 */
export async function eliminarCategoria(id: string): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.from("categorias").delete().eq("id", id).select("id")
  if (error) return fallo(mensajeErrorBD(error))
  if (!data?.length) return fallo("Esa categoría ya no existe. Recarga la página.")

  refresh()
  return { ok: true }
}

/** Sube o baja una categoría un puesto; reescribe el orden como 1, 2, 3… */
export async function moverCategoria(id: string, direccion: "arriba" | "abajo"): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { data: categorias, error } = await supabase
    .from("categorias")
    .select("id, orden")
    .order("orden")
    .order("nombre")
  if (error || !categorias) return fallo(mensajeErrorBD(error))

  const posicion = categorias.findIndex((c) => c.id === id)
  const destino = direccion === "arriba" ? posicion - 1 : posicion + 1
  if (posicion < 0 || destino < 0 || destino >= categorias.length) return { ok: true }

  const ordenadas = [...categorias]
  ;[ordenadas[posicion], ordenadas[destino]] = [ordenadas[destino], ordenadas[posicion]]

  const cambios = ordenadas
    .map((categoria, indice) => ({ id: categoria.id, orden: indice + 1, antes: categoria.orden }))
    .filter((c) => c.orden !== c.antes)

  for (const cambio of cambios) {
    const { error: errorCambio } = await supabase.from("categorias").update({ orden: cambio.orden }).eq("id", cambio.id)
    if (errorCambio) return fallo(mensajeErrorBD(errorCambio))
  }

  refresh()
  return { ok: true }
}

// Productos --------------------------------------------------------------------

/** RF-21, RF-22 · Alta de producto, con foto y stock inicial opcionales. */
export async function crearProducto(formulario: FormData): Promise<Resultado> {
  await obtenerAdmin()
  const { datos, foto } = leerFormulario(formulario)
  const validado = esquemaProductoNuevo.safeParse(datos)
  if (!validado.success) return fallo(MENSAJE_REVISAR, erroresPorCampo(validado.error))

  const supabase = await crearClienteServidor()
  let rutaFoto: string | null = null
  if (foto) {
    const subida = await subirFoto(supabase, foto)
    if (typeof subida !== "string") return subida
    rutaFoto = subida
  }

  const producto = validado.data
  const { data, error } = await supabase.rpc("crear_producto", {
    p_producto: { ...producto, foto_path: rutaFoto },
  })

  if (error) {
    await borrarFoto(supabase, rutaFoto)
    return fallo(mensajeErrorBD(error))
  }

  const id = (data as { id?: string } | null)?.id
  if (!id) return fallo(MENSAJE_ERROR_GENERICO)
  // El modal se abre en Productos: así la lista muestra ya el stock nuevo.
  refresh()
  return { ok: true, id }
}

/** RF-21 · Edición de producto. El stock no se edita aquí: cambia con movimientos. */
export async function actualizarProducto(id: string, formulario: FormData): Promise<Resultado> {
  await obtenerAdmin()
  const { datos, foto, quitarFoto } = leerFormulario(formulario)
  const validado = esquemaProducto.safeParse(datos)
  if (!validado.success) return fallo(MENSAJE_REVISAR, erroresPorCampo(validado.error))

  const supabase = await crearClienteServidor()
  const { data: actual, error: errorLectura } = await supabase
    .from("productos")
    .select("foto_path")
    .eq("id", id)
    .maybeSingle()
  if (errorLectura || !actual) return fallo("Este producto ya no existe.")

  let rutaFoto = quitarFoto ? null : actual.foto_path
  if (foto) {
    const subida = await subirFoto(supabase, foto)
    if (typeof subida !== "string") return subida
    rutaFoto = subida
  }

  const producto = validado.data
  const { error } = await supabase
    .from("productos")
    .update({
      nombre: producto.nombre,
      categoria_id: producto.categoria_id,
      unidad_venta: producto.unidad_venta,
      precio_venta: producto.precio_venta,
      stock_minimo: producto.stock_minimo ?? 0,
      descripcion: producto.descripcion || null,
      foto_path: rutaFoto,
    })
    .eq("id", id)

  if (error) {
    if (foto) await borrarFoto(supabase, rutaFoto)
    return fallo(mensajeErrorBD(error))
  }
  if (rutaFoto !== actual.foto_path) await borrarFoto(supabase, actual.foto_path)

  return { ok: true, id }
}

/** RN-03 · Los productos no se borran: se desactivan y dejan de verse en la tablet. */
export async function cambiarEstadoProducto(id: string, activo: boolean): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from("productos").update({ activo }).eq("id", id)
  if (error) return fallo(mensajeErrorBD(error))

  refresh()
  return { ok: true }
}

// Abastecimiento ---------------------------------------------------------------

/** RF-26 · Registra la entrada de mercancía. La base calcula stock y costo promedio. */
export async function registrarAbastecimiento(entrada: EntradaAbastecimiento): Promise<Resultado> {
  await obtenerAdmin()
  const validado = esquemaAbastecimiento.safeParse(entrada)
  if (!validado.success) return fallo(MENSAJE_REVISAR, erroresPorCampo(validado.error))

  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("registrar_abastecimiento", { p_abastecimiento: validado.data })
  if (error) return fallo(mensajeErrorBD(error))

  const id = (data as { id?: string } | null)?.id
  return id ? { ok: true, id } : fallo(MENSAJE_ERROR_GENERICO)
}
