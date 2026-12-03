import Dexie, { type EntityTable } from "dexie"

/**
 * Base local de la tablet (IndexedDB, sección 11.2 del plan). El POS lee y
 * escribe siempre aquí; el motor de sincronización sube y baja en segundo plano.
 * Nunca guarda costos: el servidor no los envía a la tablet.
 */

export type UnidadVenta = "unidad" | "libra"
export type RolOperador = "admin" | "dependiente"
export type MotivoSalida = "rotura" | "faltante" | "consumo_interno" | "muestra" | "otro"

export type ProductoLocal = {
  id: string
  nombre: string
  nombre_normalizado: string
  categoria_id: string
  unidad_venta: UnidadVenta
  precio_venta: number
  /** Stock oficial del servidor en la última descarga. */
  stock_actual: number
  stock_minimo: number
  foto_path: string | null
  activo: boolean
}

export type CategoriaLocal = { id: string; nombre: string; orden: number; activa: boolean }

export type UsuarioLocal = {
  id: string
  usuario: string
  correo: string
  nombre: string
  rol: RolOperador
  activo: boolean
  version_contrasena: number
  /** Huella bcrypt de la contraseña, para entrar sin conexión. */
  huella?: string
  /** version_contrasena con la que se calculó la huella. */
  version_huella?: number
}

export type LineaVentaLocal = {
  producto_id: string
  nombre: string
  unidad_venta: UnidadVenta
  cantidad: number
  precio_unitario: number
  subtotal: number
}

/**
 * pendiente: guardada en la tablet, sin subir.
 * sincronizada: el servidor la aceptó.
 * error: el servidor la rechazó por una regla; no se borra nunca sola.
 * anulada: el admin la anuló desde el panel.
 */
export type EstadoOperacion = "pendiente" | "sincronizada" | "error" | "anulada"

export type VentaLocal = {
  id: string
  numero: string
  vendedor_id: string
  vendedor_nombre: string
  total: number
  lineas: LineaVentaLocal[]
  ocurrido_en: string
  /** Día de la tienda (AAAA-MM-DD, hora de Cuba) para filtrar rápido. */
  fecha: string
  estado: EstadoOperacion
  /** Hora del servidor al aceptarla. */
  registrado_en?: string
  error?: string
  motivo_anulacion?: string
}

export type SalidaLocal = {
  id: string
  producto_id: string
  nombre: string
  unidad_venta: UnidadVenta
  cantidad: number
  motivo: MotivoSalida
  nota?: string
  usuario_id: string
  ocurrido_en: string
  fecha: string
  estado: EstadoOperacion
  registrado_en?: string
  error?: string
}

/** Operación por subir. Se crea en la misma transacción que la venta o la salida. */
export type OperacionEnCola = {
  id: string
  tipo: "venta" | "salida"
  datos: Record<string, unknown>
  creado_en: string
  intentos: number
  /** Milisegundos (Date.now) a partir de los cuales se puede reintentar. */
  siguiente_intento: number
  estado: "pendiente" | "error"
  error?: string
}

export type Meta = { clave: string; valor: unknown }

export class BaseLocal extends Dexie {
  productos!: EntityTable<ProductoLocal, "id">
  categorias!: EntityTable<CategoriaLocal, "id">
  usuarios!: EntityTable<UsuarioLocal, "id">
  ventas!: EntityTable<VentaLocal, "id">
  salidas!: EntityTable<SalidaLocal, "id">
  cola!: EntityTable<OperacionEnCola, "id">
  meta!: EntityTable<Meta, "clave">

  constructor() {
    super("pos-tienda")
    this.version(1).stores({
      productos: "id, categoria_id, nombre_normalizado",
      categorias: "id, orden",
      usuarios: "id, &correo",
      ventas: "id, fecha, [vendedor_id+fecha], estado, ocurrido_en",
      salidas: "id, fecha, estado",
      cola: "id, creado_en, estado",
      meta: "clave",
    })
  }
}

let instancia: BaseLocal | null = null

/** Base local única por pestaña. Solo existe en el navegador. */
export function bd(): BaseLocal {
  if (!instancia) instancia = new BaseLocal()
  return instancia
}

// Metadatos con tipo ------------------------------------------------------------

export type EquipoLocal = { id: string; codigo: string; nombre: string }
export type CredencialesEquipo = { correo: string; contrasena: string }
export type ConfiguracionLocal = { nombre_tienda: string; billetes_rapidos: number[] }

export type MetaTipada = {
  equipo: EquipoLocal
  credenciales: CredencialesEquipo
  /** servidor_ahora de la última descarga completa. */
  ultima_descarga: string
  configuracion: ConfiguracionLocal
  /** Último número de venta usado en esta tablet. */
  contador_ventas: number
  /** Id del usuario con la sesión abierta en el POS. */
  sesion: string | null
  /** Desfase del reloj de la tablet respecto al servidor, en ms. */
  desfase_reloj: number
  /** Fallos de acceso sin conexión por correo (RF-05). */
  intentos_locales: Record<string, number[]>
  /** La tablet fue dada de baja en el panel. */
  baja: boolean
}

export async function leerMeta<K extends keyof MetaTipada>(clave: K): Promise<MetaTipada[K] | undefined> {
  const fila = await bd().meta.get(clave)
  return fila?.valor as MetaTipada[K] | undefined
}

export async function guardarMeta<K extends keyof MetaTipada>(clave: K, valor: MetaTipada[K]): Promise<void> {
  await bd().meta.put({ clave, valor })
}
