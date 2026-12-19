"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { obtenerAdmin } from "@/lib/auth/dal"
import { BUCKET_FOTOS, PESO_MAXIMO_FOTO } from "@/lib/catalogo/fotos"
import { MENSAJE_ERROR_GENERICO, mensajeErrorBD } from "@/lib/errores-bd"
import { crearClienteServidor } from "@/lib/supabase/server"

/**
 * Acciones de la operación diaria. Cada una comprueba primero que quien llama
 * es el admin; las reglas las vuelve a aplicar la base de datos.
 */
export type Resultado = { ok: true; id?: string } | { ok: false; error: string }

const fallo = (error: string): Resultado => ({ ok: false, error })
const UUID = z.uuid()

function motivoValido(motivo: string) {
  const limpio = motivo.trim()
  return limpio.length >= 3 && limpio.length <= 300 ? limpio : null
}

// Anulaciones (RF-44, RF-30) -------------------------------------------------------

export async function anularVenta(id: string, motivo: string): Promise<Resultado> {
  await obtenerAdmin()
  const limpio = motivoValido(motivo)
  if (!UUID.safeParse(id).success) return fallo(MENSAJE_ERROR_GENERICO)
  if (!limpio) return fallo("Escribe el motivo de la anulación (de 3 a 300 caracteres).")
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("anular_venta", { p_venta_id: id, p_motivo: limpio })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

export async function anularSalida(id: string, motivo: string): Promise<Resultado> {
  await obtenerAdmin()
  const limpio = motivoValido(motivo)
  if (!UUID.safeParse(id).success) return fallo(MENSAJE_ERROR_GENERICO)
  if (!limpio) return fallo("Escribe el motivo de la anulación (de 3 a 300 caracteres).")
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("anular_salida", { p_salida_id: id, p_motivo: limpio })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

// Nota del día (RF-19) -------------------------------------------------------------

export async function guardarNotaDia(fecha: string, nota: string): Promise<Resultado> {
  const admin = await obtenerAdmin()
  if (!z.iso.date().safeParse(fecha).success) return fallo("Fecha no válida.")
  const limpia = nota.trim()
  if (limpia.length < 1 || limpia.length > 500) return fallo("La nota debe tener de 1 a 500 caracteres.")
  const supabase = await crearClienteServidor()
  const { error } = await supabase
    .from("notas_dia")
    .upsert({ fecha, nota: limpia, usuario_id: admin.id })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

// Conteos y ajustes (RF-31 a RF-33) ---------------------------------------------------

export async function crearConteo(alcance: "todo" | "categoria", categoriaId?: string): Promise<Resultado> {
  await obtenerAdmin()
  if (alcance === "categoria" && !UUID.safeParse(categoriaId).success) return fallo("Elige la categoría que vas a contar.")
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("crear_conteo", {
    p_alcance: alcance,
    ...(alcance === "categoria" ? { p_categoria_id: categoriaId } : {}),
  })
  if (error) return fallo(mensajeErrorBD(error))
  return { ok: true, id: data as string }
}

/** Guarda lo contado de una línea (vacío = sin contar). Se llama al salir de cada campo. */
export async function anotarConteo(lineaId: number, cantidad: number | null): Promise<Resultado> {
  await obtenerAdmin()
  if (cantidad !== null && (!Number.isFinite(cantidad) || cantidad < 0 || Math.round(cantidad * 100) !== cantidad * 100)) {
    return fallo("La cantidad debe ser 0 o más, con 2 decimales como máximo.")
  }
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase
    .from("conteo_lineas")
    .update({ cantidad_contada: cantidad, contado_en: cantidad === null ? null : new Date().toISOString() }, { count: "exact" })
    .eq("id", lineaId)
  if (error) return fallo(mensajeErrorBD(error))
  if (count === 0) return fallo("Ese conteo ya no está abierto.")
  return { ok: true }
}

export async function confirmarConteo(id: string): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("confirmar_conteo", { p_conteo_id: id })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

export async function cancelarConteo(id: string): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { error, count } = await supabase
    .from("conteos")
    .update({ estado: "cancelado" }, { count: "exact" })
    .eq("id", id)
    .eq("estado", "abierto")
  if (error) return fallo(mensajeErrorBD(error))
  if (count === 0) return fallo("Ese conteo ya no está abierto.")
  refresh()
  return { ok: true }
}

/** RF-33 · Ajuste suelto: el stock pasa a ser la cantidad real, con motivo. */
export async function registrarAjuste(productoId: string, cantidadReal: number, motivo: string): Promise<Resultado> {
  await obtenerAdmin()
  const limpio = motivoValido(motivo)
  if (!limpio) return fallo("Escribe el motivo del ajuste (de 3 a 300 caracteres).")
  if (!Number.isFinite(cantidadReal) || cantidadReal < 0) return fallo("La cantidad real debe ser 0 o más.")
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("registrar_ajuste", {
    p_producto_id: productoId,
    p_cantidad_real: cantidadReal,
    p_motivo: limpio,
  })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

// Ventas desde el panel (mostrador del admin) --------------------------------------

export type ResultadoVenta = { ok: true; numero: string } | { ok: false; error: string }

const esquemaLineaVenta = z.object({
  producto_id: UUID,
  cantidad: z.number().positive({ error: "La cantidad debe ser mayor que 0." }).max(99_999),
})

/**
 * El admin cobra una venta desde el panel. La base calcula precio y costo con el
 * catálogo actual, descuenta stock y la firma a nombre del admin (vendedor).
 */
export async function registrarVentaMostrador(
  lineas: { producto_id: string; cantidad: number }[],
): Promise<ResultadoVenta> {
  await obtenerAdmin()
  const validado = z.array(esquemaLineaVenta).min(1, { error: "Añade al menos un producto." }).max(200).safeParse(lineas)
  if (!validado.success) return { ok: false, error: validado.error.issues[0]?.message ?? "Añade al menos un producto." }

  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("registrar_venta_mostrador", {
    p_venta: { id: crypto.randomUUID(), lineas: validado.data },
  })
  if (error) return { ok: false, error: mensajeErrorBD(error) }

  const numero = (data as { numero?: string } | null)?.numero
  if (!numero) return { ok: false, error: MENSAJE_ERROR_GENERICO }
  refresh()
  return { ok: true, numero }
}

// Dependientes (RF-37) -------------------------------------------------------------

const esquemaNuevoDependiente = z.object({
  nombre: z.string().trim().min(2, { error: "El nombre debe tener al menos 2 letras." }).max(80),
  usuario: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,30}$/, { error: "De 3 a 30 caracteres: letras sin tildes, números, punto o guion." }),
  contrasena: z.string().min(6, { error: "Al menos 6 caracteres." }).max(72),
})

export type ResultadoFormulario = Resultado | { ok: false; error: string; campos: Record<string, string> }

export async function crearDependiente(datos: { nombre: string; usuario: string; contrasena: string }): Promise<ResultadoFormulario> {
  await obtenerAdmin()
  const validado = esquemaNuevoDependiente.safeParse(datos)
  if (!validado.success) {
    const campos: Record<string, string> = {}
    for (const p of validado.error.issues) campos[String(p.path[0])] ??= p.message
    return { ok: false, error: "Revisa los campos marcados.", campos }
  }
  const supabase = await crearClienteServidor()
  const { data, error } = await supabase.rpc("crear_dependiente", {
    p_nombre: validado.data.nombre,
    p_usuario: validado.data.usuario,
    p_contrasena: validado.data.contrasena,
  })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true, id: (data as { id: string }).id }
}

export async function renombrarDependiente(id: string, nombre: string): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("renombrar_dependiente", { p_id: id, p_nombre: nombre })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

export async function cambiarContrasenaDependiente(id: string, contrasena: string): Promise<Resultado> {
  await obtenerAdmin()
  if (contrasena.length < 6) return fallo("La contraseña debe tener al menos 6 caracteres.")
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("cambiar_contrasena_dependiente", { p_id: id, p_contrasena: contrasena })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

export async function cambiarEstadoDependiente(id: string, activo: boolean): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("cambiar_estado_dependiente", { p_id: id, p_activo: activo })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

/**
 * Elimina por completo a un dependiente: su perfil, su cuenta de Auth y sus
 * intentos de acceso. Si tiene ventas u otra actividad, la base lo impide y el
 * mensaje propone desactivarlo. También borra su foto del almacenamiento.
 */
export async function eliminarDependiente(id: string): Promise<Resultado> {
  await obtenerAdmin()
  if (!UUID.safeParse(id).success) return fallo(MENSAJE_ERROR_GENERICO)
  const supabase = await crearClienteServidor()
  // Se lee la foto antes de borrar para poder quitarla del almacenamiento después.
  const { data: perfil } = await supabase.from("perfiles").select("foto_path").eq("id", id).maybeSingle()
  const { error } = await supabase.rpc("eliminar_dependiente", { p_id: id })
  if (error) return fallo(mensajeErrorBD(error))
  if (perfil?.foto_path) await supabase.storage.from(BUCKET_FOTOS).remove([perfil.foto_path])
  refresh()
  return { ok: true }
}

/** Cambia o quita la foto de perfil de un dependiente (misma gestión que las de producto). */
export async function cambiarFotoDependiente(id: string, formulario: FormData): Promise<Resultado> {
  await obtenerAdmin()
  if (!UUID.safeParse(id).success) return fallo(MENSAJE_ERROR_GENERICO)
  const supabase = await crearClienteServidor()
  const { data: perfil, error: errorLectura } = await supabase.from("perfiles").select("foto_path").eq("id", id).maybeSingle()
  if (errorLectura || !perfil) return fallo("Ese dependiente no existe. Recarga la página.")

  const fotoBruta = formulario.get("foto")
  const foto = fotoBruta instanceof File && fotoBruta.size > 0 ? fotoBruta : null
  const quitar = formulario.get("quitar_foto") === "1"

  let ruta = quitar ? null : perfil.foto_path
  if (foto) {
    if (foto.type !== "image/webp" || foto.size > PESO_MAXIMO_FOTO) return fallo("La foto no es válida. Elige otra imagen.")
    const nueva = `${crypto.randomUUID()}.webp`
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS)
      .upload(nueva, foto, { contentType: "image/webp", cacheControl: "31536000", upsert: false })
    if (errorSubida) return fallo("No se pudo subir la foto. Inténtalo de nuevo.")
    ruta = nueva
  }

  const { error } = await supabase.rpc("cambiar_foto_dependiente", { p_id: id, p_foto_path: ruta })
  if (error) {
    if (foto && ruta) await supabase.storage.from(BUCKET_FOTOS).remove([ruta])
    return fallo(mensajeErrorBD(error))
  }
  // La foto anterior deja de usarse: se borra para no dejar huérfanas.
  if (ruta !== perfil.foto_path && perfil.foto_path) await supabase.storage.from(BUCKET_FOTOS).remove([perfil.foto_path])
  refresh()
  return { ok: true }
}

/** Cambia o quita la foto de perfil del propio admin con sesión. */
export async function cambiarMiFoto(formulario: FormData): Promise<Resultado> {
  const admin = await obtenerAdmin()
  const supabase = await crearClienteServidor()

  const fotoBruta = formulario.get("foto")
  const foto = fotoBruta instanceof File && fotoBruta.size > 0 ? fotoBruta : null
  const quitar = formulario.get("quitar_foto") === "1"

  let ruta = quitar ? null : admin.foto_path
  if (foto) {
    if (foto.type !== "image/webp" || foto.size > PESO_MAXIMO_FOTO) return fallo("La foto no es válida. Elige otra imagen.")
    const nueva = `${crypto.randomUUID()}.webp`
    const { error: errorSubida } = await supabase.storage
      .from(BUCKET_FOTOS)
      .upload(nueva, foto, { contentType: "image/webp", cacheControl: "31536000", upsert: false })
    if (errorSubida) return fallo("No se pudo subir la foto. Inténtalo de nuevo.")
    ruta = nueva
  }

  const { error } = await supabase.rpc("cambiar_mi_foto", { p_foto_path: ruta })
  if (error) {
    if (foto && ruta) await supabase.storage.from(BUCKET_FOTOS).remove([ruta])
    return fallo(mensajeErrorBD(error))
  }
  // La foto anterior deja de usarse: se borra para no dejar huérfanas.
  if (ruta !== admin.foto_path && admin.foto_path) await supabase.storage.from(BUCKET_FOTOS).remove([admin.foto_path])
  refresh()
  return { ok: true }
}

// Tablets y configuración (RF-41, RF-42, RF-48) --------------------------------------

export async function darDeBajaEquipo(id: string): Promise<Resultado> {
  await obtenerAdmin()
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("dar_de_baja_equipo", { p_id: id })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

const esquemaConfiguracion = z.object({
  nombre_tienda: z.string().trim().min(2, { error: "De 2 a 60 caracteres." }).max(60, { error: "De 2 a 60 caracteres." }),
})

export async function guardarConfiguracion(datos: z.input<typeof esquemaConfiguracion>): Promise<ResultadoFormulario> {
  await obtenerAdmin()
  const validado = esquemaConfiguracion.safeParse(datos)
  if (!validado.success) {
    const campos: Record<string, string> = {}
    for (const p of validado.error.issues) campos[String(p.path[0])] ??= p.message
    return { ok: false, error: "Revisa los campos marcados.", campos }
  }
  const supabase = await crearClienteServidor()
  const { error } = await supabase.from("configuracion").update(validado.data).eq("id", true)
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}

/** RF-48 · El admin cambia su propia contraseña: primero comprueba la actual. */
export async function cambiarMiContrasena(actual: string, nueva: string): Promise<Resultado> {
  const admin = await obtenerAdmin()
  if (nueva.length < 8) return fallo("La nueva contraseña debe tener al menos 8 caracteres.")
  if (nueva === actual) return fallo("La nueva contraseña tiene que ser distinta de la actual.")
  const supabase = await crearClienteServidor()
  const comprobacion = await supabase.auth.signInWithPassword({ email: admin.correo, password: actual })
  if (comprobacion.error) return fallo("La contraseña actual no es correcta.")
  const { error } = await supabase.auth.updateUser({ password: nueva })
  if (error) return fallo(error.code === "weak_password" ? "Esa contraseña es demasiado débil. Elige otra más larga." : MENSAJE_ERROR_GENERICO)
  return { ok: true }
}

// Salida desde el panel (RF-29) -------------------------------------------------------

const MOTIVOS = ["rotura", "faltante", "consumo_interno", "muestra", "otro"] as const

export async function registrarSalidaPanel(datos: {
  productoId: string
  cantidad: number
  motivo: (typeof MOTIVOS)[number]
  nota?: string
}): Promise<Resultado> {
  await obtenerAdmin()
  if (!UUID.safeParse(datos.productoId).success) return fallo("Elige el producto.")
  if (!MOTIVOS.includes(datos.motivo)) return fallo("Elige el motivo.")
  if (!Number.isFinite(datos.cantidad) || datos.cantidad <= 0) return fallo("La cantidad debe ser mayor que 0.")
  const nota = datos.nota?.trim() || null
  if (datos.motivo === "otro" && (nota?.length ?? 0) < 3) return fallo("Con el motivo «Otro» escribe una nota.")
  const supabase = await crearClienteServidor()
  const { error } = await supabase.rpc("registrar_salida", {
    p_salida: { id: crypto.randomUUID(), producto_id: datos.productoId, cantidad: datos.cantidad, motivo: datos.motivo, nota },
  })
  if (error) return fallo(mensajeErrorBD(error))
  refresh()
  return { ok: true }
}
