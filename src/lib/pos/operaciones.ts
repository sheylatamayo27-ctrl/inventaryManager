/**
 * Lo que hace la persona en la tablet: registrar el equipo, entrar, vender y
 * registrar salidas. Todo se guarda primero en la base local y después lo sube
 * el motor de sincronización (RF-12): con o sin internet funciona igual.
 */
import { fechaTienda } from "@/lib/formato"
import { mensajeErrorBD } from "@/lib/errores-bd"
import { bd, guardarMeta, leerMeta, type LineaVentaLocal, type MotivoSalida, type UsuarioLocal, type VentaLocal } from "./bd-local"
import { clienteEquipo, clienteTemporal } from "./cliente-equipo"
import {
  calcularHuella,
  comprobarHuella,
  esperaPorBloqueo,
  fallosVigentes,
  generarContrasenaEquipo,
} from "./credenciales"
import { sincronizar } from "./sincronizacion"
import { correoDesdeUsuario, numeroDeVenta, subtotal, totalOrden, type LineaOrden } from "./venta"

export type Resultado<T = void> = { ok: true; valor: T } | { ok: false; error: string }

const SIN_CONEXION = "Sin conexión a internet. Conéctate e inténtalo de nuevo."

// Registro de la tablet (F1) ------------------------------------------------------

/**
 * El admin registra esta tablet: entra con su cuenta (sin guardarla), se crea la
 * cuenta técnica del equipo y la tablet queda con su propia sesión. Al terminar,
 * el admin queda dentro del POS.
 */
export async function registrarTablet(datos: {
  correo: string
  contrasena: string
  nombreEquipo: string
}): Promise<Resultado<UsuarioLocal>> {
  if (!navigator.onLine) return { ok: false, error: "Para registrar la tablet hace falta internet." }

  const temporal = clienteTemporal()
  const correo = datos.correo.trim().toLowerCase()
  const acceso = await temporal.auth.signInWithPassword({ email: correo, password: datos.contrasena })
  if (acceso.error) {
    return { ok: false, error: acceso.error.status === 400 ? "Correo o contraseña incorrectos." : SIN_CONEXION }
  }

  const { data: perfil } = await temporal
    .from("perfiles")
    .select("id, usuario, correo, nombre, rol, activo, version_contrasena")
    .eq("id", acceso.data.user.id)
    .maybeSingle()
  if (!perfil || perfil.rol !== "admin" || !perfil.activo) {
    await temporal.auth.signOut()
    return { ok: false, error: "Solo el administrador puede registrar la tablet." }
  }

  const contrasenaEquipo = generarContrasenaEquipo()
  const registro = await temporal.rpc("registrar_equipo", { p_nombre: datos.nombreEquipo, p_contrasena: contrasenaEquipo })
  await temporal.auth.signOut()
  if (registro.error) return { ok: false, error: mensajeErrorBD(registro.error) }

  const equipo = registro.data as { id: string; codigo: string; nombre: string; correo: string }
  const entrada = await clienteEquipo().auth.signInWithPassword({ email: equipo.correo, password: contrasenaEquipo })
  if (entrada.error) return { ok: false, error: "La tablet se registró pero no pudo conectarse. Inténtalo de nuevo." }

  // Pide al navegador que no borre los datos de la tablet (sección 11.5).
  await navigator.storage?.persist?.().catch(() => false)

  await bd().transaction("rw", [bd().meta, bd().usuarios], async () => {
    await guardarMeta("equipo", { id: equipo.id, codigo: equipo.codigo, nombre: equipo.nombre })
    await guardarMeta("credenciales", { correo: equipo.correo, contrasena: contrasenaEquipo })
    await guardarMeta("baja", false)
    await guardarMeta("contador_ventas", 0)
  })

  await sincronizar({ forzarDescarga: true })

  const usuario: UsuarioLocal = {
    id: perfil.id,
    usuario: perfil.usuario,
    correo: perfil.correo,
    nombre: perfil.nombre,
    rol: "admin",
    activo: true,
    version_contrasena: perfil.version_contrasena,
    huella: await calcularHuella(datos.contrasena),
    version_huella: perfil.version_contrasena,
  }
  await bd().usuarios.put(usuario)
  await guardarMeta("sesion", usuario.id)
  return { ok: true, valor: usuario }
}

// Entrar y salir ------------------------------------------------------------------

function textoEspera(ms: number) {
  const minutos = Math.ceil(ms / 60_000)
  return `Demasiados intentos fallidos. Espera ${minutos} ${minutos === 1 ? "minuto" : "minutos"} y vuelve a intentarlo.`
}

async function registrarFalloLocal(correo: string) {
  const ahora = Date.now()
  const intentos = (await leerMeta("intentos_locales")) ?? {}
  intentos[correo] = [...fallosVigentes(intentos[correo], ahora), ahora]
  await guardarMeta("intentos_locales", intentos)
}

async function limpiarFallosLocales(correo: string) {
  const intentos = (await leerMeta("intentos_locales")) ?? {}
  delete intentos[correo]
  await guardarMeta("intentos_locales", intentos)
}

/**
 * RF-46 · «Usuario o correo» y contraseña. Con conexión se comprueba en el
 * servidor y se guarda la huella; sin conexión se compara con la huella.
 */
export async function iniciarSesion(textoUsuario: string, contrasena: string): Promise<Resultado<UsuarioLocal>> {
  const correo = correoDesdeUsuario(textoUsuario)
  if (!textoUsuario.trim() || !contrasena) return { ok: false, error: "Escribe tu usuario y tu contraseña." }

  const espera = esperaPorBloqueo((await leerMeta("intentos_locales"))?.[correo], Date.now())
  if (espera > 0) return { ok: false, error: textoEspera(espera) }

  if (navigator.onLine) {
    const { data, error } = await clienteEquipo().rpc("verificar_credenciales", { p_correo: correo, p_contrasena: contrasena })
    if (!error) {
      const respuesta = data as {
        ok: boolean
        error?: string
        reintentar_en?: string
        usuario?: Omit<UsuarioLocal, "activo" | "huella" | "version_huella">
      }
      if (!respuesta.ok) {
        await registrarFalloLocal(correo)
        if (respuesta.error === "BLOQUEADO") {
          return { ok: false, error: textoEspera(new Date(respuesta.reintentar_en ?? 0).getTime() - Date.now()) }
        }
        return { ok: false, error: "Usuario o contraseña incorrectos." }
      }
      const servidor = respuesta.usuario!
      const usuario: UsuarioLocal = {
        ...servidor,
        activo: true,
        huella: await calcularHuella(contrasena),
        version_huella: servidor.version_contrasena,
      }
      await bd().usuarios.put(usuario)
      await limpiarFallosLocales(correo)
      await guardarMeta("sesion", usuario.id)
      return { ok: true, valor: usuario }
    }
    if (error.code === "42501") {
      await guardarMeta("baja", true)
      return { ok: false, error: mensajeErrorBD(error) }
    }
    // Error de red: se sigue con la comprobación sin conexión.
  }

  const local = await bd().usuarios.where("correo").equals(correo).first()
  if (!local || !local.activo) {
    await registrarFalloLocal(correo)
    return { ok: false, error: "Usuario o contraseña incorrectos." }
  }
  if (!local.huella || local.version_huella !== local.version_contrasena) {
    return {
      ok: false,
      error: "Sin conexión no puedes entrar: la primera vez (o tras cambiar la contraseña) hay que entrar con internet.",
    }
  }
  if (!(await comprobarHuella(contrasena, local.huella))) {
    await registrarFalloLocal(correo)
    return { ok: false, error: "Usuario o contraseña incorrectos." }
  }
  await limpiarFallosLocales(correo)
  await guardarMeta("sesion", local.id)
  return { ok: true, valor: local }
}

/** RF-04 · Con más de 50 ventas sin subir no se puede cambiar de usuario. */
export const LIMITE_PENDIENTES_CAMBIO_USUARIO = 50

export async function cerrarSesion(): Promise<Resultado> {
  const pendientes = await bd().cola.where("estado").equals("pendiente").count()
  if (pendientes > LIMITE_PENDIENTES_CAMBIO_USUARIO) {
    return {
      ok: false,
      error: `Hay ${pendientes} operaciones sin subir. Conéctate a internet para que se suban antes de cambiar de usuario.`,
    }
  }
  await guardarMeta("sesion", null)
  return { ok: true, valor: undefined }
}

// Venta y salida ------------------------------------------------------------------

/** RF-12 · Guarda la venta y su operación de subida en una sola transacción. */
export async function guardarVenta(vendedor: UsuarioLocal, orden: LineaOrden[]): Promise<Resultado<VentaLocal>> {
  if (orden.length === 0) return { ok: false, error: "La orden está vacía." }
  const base = bd()
  const ahora = new Date()
  const id = crypto.randomUUID()
  const lineas: LineaVentaLocal[] = orden.map((l) => ({
    producto_id: l.producto_id,
    nombre: l.nombre,
    unidad_venta: l.unidad_venta,
    cantidad: l.cantidad,
    precio_unitario: l.precio_unitario,
    subtotal: subtotal(l),
  }))
  const total = totalOrden(orden)

  const venta = await base.transaction("rw", [base.ventas, base.cola, base.meta], async () => {
    const equipo = await leerMeta("equipo")
    if (!equipo) throw new Error("Tablet sin registrar")
    const consecutivo = ((await leerMeta("contador_ventas")) ?? 0) + 1
    await guardarMeta("contador_ventas", consecutivo)

    const nueva: VentaLocal = {
      id,
      numero: numeroDeVenta(equipo.codigo, consecutivo),
      vendedor_id: vendedor.id,
      vendedor_nombre: vendedor.nombre,
      total,
      lineas,
      ocurrido_en: ahora.toISOString(),
      fecha: fechaTienda(ahora),
      estado: "pendiente",
    }
    await base.ventas.add(nueva)
    await base.cola.add({
      id,
      tipo: "venta",
      creado_en: nueva.ocurrido_en,
      intentos: 0,
      siguiente_intento: 0,
      estado: "pendiente",
      datos: {
        id,
        numero: nueva.numero,
        vendedor_id: vendedor.id,
        ocurrido_en: nueva.ocurrido_en,
        total,
        lineas: lineas.map((l) => ({ producto_id: l.producto_id, cantidad: l.cantidad, precio_unitario: l.precio_unitario })),
      },
    })
    return nueva
  })

  void sincronizar()
  return { ok: true, valor: venta }
}

export async function guardarSalida(
  usuario: UsuarioLocal,
  datos: { productoId: string; cantidad: number; motivo: MotivoSalida; nota?: string },
): Promise<Resultado> {
  const base = bd()
  const producto = await base.productos.get(datos.productoId)
  if (!producto) return { ok: false, error: "Ese producto ya no está en la tablet." }
  const ahora = new Date()
  const id = crypto.randomUUID()
  const nota = datos.nota?.trim() || undefined

  await base.transaction("rw", [base.salidas, base.cola], async () => {
    await base.salidas.add({
      id,
      producto_id: producto.id,
      nombre: producto.nombre,
      unidad_venta: producto.unidad_venta,
      cantidad: datos.cantidad,
      motivo: datos.motivo,
      nota,
      usuario_id: usuario.id,
      ocurrido_en: ahora.toISOString(),
      fecha: fechaTienda(ahora),
      estado: "pendiente",
    })
    await base.cola.add({
      id,
      tipo: "salida",
      creado_en: ahora.toISOString(),
      intentos: 0,
      siguiente_intento: 0,
      estado: "pendiente",
      datos: {
        id,
        producto_id: producto.id,
        cantidad: datos.cantidad,
        motivo: datos.motivo,
        nota: nota ?? null,
        usuario_id: usuario.id,
        ocurrido_en: ahora.toISOString(),
      },
    })
  })

  void sincronizar()
  return { ok: true, valor: undefined }
}
