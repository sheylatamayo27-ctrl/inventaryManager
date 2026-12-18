/**
 * Motor de sincronización de la tablet (secciones 11.3 y 11.4 del plan).
 *
 *  - Sube la cola en orden, de una en una. Cada operación lleva su UUID: el
 *    servidor no la duplica aunque llegue dos veces, así que reintentar es seguro.
 *  - Si falla la red, reintenta con espera creciente (5 s, 15 s, 1 min, 5 min).
 *  - Si el servidor la rechaza por una regla, queda «Con error» y nunca se borra sola.
 *  - Después baja lo que cambió (productos, stock, usuarios, ventas anuladas).
 */
import { fechaTienda, restarDias } from "@/lib/formato"
import { mensajeErrorBD } from "@/lib/errores-bd"
import {
  bd,
  guardarMeta,
  leerMeta,
  type CategoriaLocal,
  type OperacionEnCola,
  type ProductoLocal,
  type UsuarioLocal,
} from "./bd-local"
import { clienteEquipo, type ClienteEquipo } from "./cliente-equipo"

const ESPERAS_MS = [5_000, 15_000, 60_000, 300_000]
/** Margen al pedir cambios: cubre transacciones que confirmaron un poco tarde. */
const MARGEN_DESCARGA_MS = 2 * 60 * 1000
const DIAS_QUE_SE_GUARDAN = 7

type ErrorSupabase = { code?: string; message?: string; details?: string; status?: number } | null

/** Clases SQLSTATE pasajeras: conexión, concurrencia, recursos, servidor ocupado. */
const CLASES_PASAJERAS = ["08", "40", "53", "55", "57", "58"]

/** Rechazo por una regla de negocio o un dato inválido: reintentar no lo arregla. */
export function esRechazoDeRegla(error: ErrorSupabase): boolean {
  const codigo = error?.code ?? ""
  if (!/^[0-9A-Z]{5}$/.test(codigo) || codigo === "42501") return false
  return !CLASES_PASAJERAS.includes(codigo.slice(0, 2))
}

function esBajaDelEquipo(error: ErrorSupabase): boolean {
  return error?.code === "42501" && (error.message ?? "").includes("EQUIPO_NO_AUTORIZADO")
}

/** Sesión de la cuenta técnica; si se perdió, entra otra vez con las credenciales guardadas. */
async function sesionEquipo(): Promise<ClienteEquipo | null> {
  const supabase = clienteEquipo()
  const { data } = await supabase.auth.getSession()
  if (data.session) return supabase

  const credenciales = await leerMeta("credenciales")
  if (!credenciales) return null
  const { error } = await supabase.auth.signInWithPassword({ email: credenciales.correo, password: credenciales.contrasena })
  if (error) {
    // Credenciales rechazadas: la cuenta técnica fue revocada.
    if (error.status === 400) await guardarMeta("baja", true)
    return null
  }
  return supabase
}

// Subida ------------------------------------------------------------------------

async function subirOperacion(supabase: ClienteEquipo, operacion: OperacionEnCola): Promise<"ok" | "red" | "baja"> {
  const { data, error } =
    operacion.tipo === "venta"
      ? await supabase.rpc("registrar_venta", { p_venta: operacion.datos as never })
      : await supabase.rpc("registrar_salida", { p_salida: operacion.datos as never })

  const local = operacion.tipo === "venta" ? bd().ventas : bd().salidas

  if (!error) {
    const resultado = (data ?? {}) as { registrado_en?: string; estado?: string }
    await bd().transaction("rw", [bd().cola, local], async () => {
      await local.update(operacion.id, {
        estado: resultado.estado === "anulada" ? "anulada" : "sincronizada",
        registrado_en: resultado.registrado_en ?? new Date().toISOString(),
        error: undefined,
      })
      await bd().cola.delete(operacion.id)
    })
    return "ok"
  }

  if (esBajaDelEquipo(error)) {
    await guardarMeta("baja", true)
    return "baja"
  }

  if (esRechazoDeRegla(error)) {
    const mensaje = mensajeErrorBD(error)
    await bd().transaction("rw", [bd().cola, local], async () => {
      await bd().cola.update(operacion.id, { estado: "error", error: mensaje, intentos: operacion.intentos + 1 })
      await local.update(operacion.id, { estado: "error", error: mensaje })
    })
    return "ok"
  }

  // Red caída, servidor no disponible o sesión vencida: se reintenta después.
  const intentos = operacion.intentos + 1
  await bd().cola.update(operacion.id, {
    intentos,
    siguiente_intento: Date.now() + ESPERAS_MS[Math.min(intentos - 1, ESPERAS_MS.length - 1)],
  })
  if (error.code === "PGRST301" || error.code === "PGRST303") await supabase.auth.refreshSession()
  return "red"
}

async function subirCola(supabase: ClienteEquipo): Promise<{ estado: "ok" | "red" | "baja"; subidas: number }> {
  const pendientes = await bd().cola.where("estado").equals("pendiente").sortBy("creado_en")
  const ahora = Date.now()
  let subidas = 0
  for (const operacion of pendientes) {
    if (operacion.siguiente_intento > ahora) return { estado: "red", subidas }
    const resultado = await subirOperacion(supabase, operacion)
    // En orden: si una no pudo subir por la red, las siguientes esperan.
    if (resultado !== "ok") return { estado: resultado, subidas }
    subidas++
  }
  return { estado: "ok", subidas }
}

// Descarga ----------------------------------------------------------------------

type Cambios = {
  servidor_ahora: string
  equipo: { id: string; codigo: string; nombre: string } | null
  configuracion: { nombre_tienda: string } | null
  categorias: CategoriaLocal[]
  /** Id de las categorías borradas en el panel desde la última descarga (RF-24). */
  categorias_borradas?: string[]
  productos: ProductoLocal[]
  usuarios: Omit<UsuarioLocal, "huella" | "version_huella">[]
  /** Id de los dependientes eliminados en el panel desde la última descarga (RF-37). */
  usuarios_borrados?: string[]
  ventas_anuladas: { id: string; motivo: string; anulada_en: string }[]
}

async function descargarCambios(supabase: ClienteEquipo): Promise<"ok" | "red" | "baja"> {
  const anterior = await leerMeta("ultima_descarga")
  const desde = anterior ? new Date(new Date(anterior).getTime() - MARGEN_DESCARGA_MS).toISOString() : undefined

  const { data, error } = await supabase.rpc("cambios_desde", desde ? { p_desde: desde } : {})
  if (error) {
    if (esBajaDelEquipo(error)) {
      await guardarMeta("baja", true)
      return "baja"
    }
    return "red"
  }
  const cambios = data as unknown as Cambios
  const base = bd()

  await base.transaction("rw", [base.productos, base.categorias, base.usuarios, base.ventas, base.meta], async () => {
    if (cambios.productos.length) await base.productos.bulkPut(cambios.productos)
    if (cambios.categorias.length) await base.categorias.bulkPut(cambios.categorias)
    // Una categoría borrada no puede tener productos, así que basta con quitarla.
    if (cambios.categorias_borradas?.length) await base.categorias.bulkDelete(cambios.categorias_borradas)

    const sesion = await leerMeta("sesion")
    for (const usuario of cambios.usuarios) {
      const local = await base.usuarios.get(usuario.id)
      // Si cambió la contraseña, la huella guardada ya no vale (sección 11.4).
      const conservarHuella = local?.huella && local.version_huella === usuario.version_contrasena
      await base.usuarios.put({
        ...usuario,
        huella: conservarHuella ? local.huella : undefined,
        version_huella: conservarHuella ? local.version_huella : undefined,
      })
      if (sesion === usuario.id && (!usuario.activo || !conservarHuella)) await guardarMeta("sesion", null)
    }

    // Dependientes eliminados: se quitan de la base local y, si era el que tenía
    // la sesión abierta, se cierra (ya no podrá entrar en esta tablet).
    if (cambios.usuarios_borrados?.length) {
      await base.usuarios.bulkDelete(cambios.usuarios_borrados)
      if (sesion && cambios.usuarios_borrados.includes(sesion)) await guardarMeta("sesion", null)
    }

    for (const anulada of cambios.ventas_anuladas) {
      await base.ventas.update(anulada.id, { estado: "anulada", motivo_anulacion: anulada.motivo })
    }

    if (cambios.equipo) await guardarMeta("equipo", cambios.equipo)
    if (cambios.configuracion) {
      await guardarMeta("configuracion", { nombre_tienda: cambios.configuracion.nombre_tienda })
    }
    await guardarMeta("desfase_reloj", new Date(cambios.servidor_ahora).getTime() - Date.now())
    await guardarMeta("ultima_descarga", cambios.servidor_ahora)
  })

  await limpiarAntiguas()
  return "ok"
}

/** Ventas y salidas ya subidas de hace más de 7 días dejan de guardarse en la tablet. */
async function limpiarAntiguas() {
  const limite = restarDias(fechaTienda(new Date()), DIAS_QUE_SE_GUARDAN)
  const base = bd()
  await base.ventas
    .where("fecha")
    .below(limite)
    .filter((v) => v.estado === "sincronizada" || v.estado === "anulada")
    .delete()
  await base.salidas
    .where("fecha")
    .below(limite)
    .filter((s) => s.estado === "sincronizada")
    .delete()
}

// Ciclo completo ------------------------------------------------------------------

export type ResultadoCiclo = "ok" | "sin-conexion" | "red" | "baja" | "sin-registrar"

let enCurso: Promise<ResultadoCiclo> | null = null
let ultimaDescargaMs = 0

/**
 * Sube la cola y, si hace falta, baja los cambios. Solo corre un ciclo a la vez;
 * si ya hay uno en marcha devuelve ese mismo.
 */
export function sincronizar({ forzarDescarga = false } = {}): Promise<ResultadoCiclo> {
  if (enCurso) return enCurso
  enCurso = (async (): Promise<ResultadoCiclo> => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return "sin-conexion"
    if (!(await leerMeta("equipo"))) return "sin-registrar"
    if (await leerMeta("baja")) return "baja"

    const supabase = await sesionEquipo()
    if (!supabase) return (await leerMeta("baja")) ? "baja" : "red"

    const subida = await subirCola(supabase)
    if (subida.estado === "baja") return "baja"

    // Después de cada subida y, si no, cada minuto (sección 11.4).
    if (forzarDescarga || subida.subidas > 0 || Date.now() - ultimaDescargaMs > 60_000) {
      const descarga = await descargarCambios(supabase)
      if (descarga === "ok") ultimaDescargaMs = Date.now()
      if (descarga !== "ok") return descarga
    }
    return subida.estado
  })()
    .catch((): ResultadoCiclo => "red")
    .finally(() => {
      enCurso = null
    })
  return enCurso
}

/** Reintenta ya las operaciones que esperaban por la red (al volver la conexión). */
export async function reintentarAhora() {
  await bd().cola.where("estado").equals("pendiente").modify({ siguiente_intento: 0 })
  return sincronizar()
}
