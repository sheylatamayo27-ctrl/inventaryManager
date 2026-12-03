/**
 * Reglas de la orden del POS, sin efectos: se prueban aparte y la pantalla solo
 * las usa. Repiten los redondeos de la base (subtotal = round(cantidad × precio, 2))
 * para que el total que ve el dependiente sea exactamente el que acepta el servidor.
 */
import type { UnidadVenta } from "./bd-local"

export type LineaOrden = {
  producto_id: string
  nombre: string
  unidad_venta: UnidadVenta
  precio_unitario: number
  cantidad: number
}

/** Céntimos enteros: evita errores de coma flotante al sumar dinero. */
export function aCentimos(valor: number): number {
  return Math.round((valor + Math.sign(valor) * Number.EPSILON) * 100)
}

export function subtotal(linea: Pick<LineaOrden, "cantidad" | "precio_unitario">): number {
  return aCentimos(linea.cantidad * linea.precio_unitario) / 100
}

export function totalOrden(lineas: Pick<LineaOrden, "cantidad" | "precio_unitario">[]): number {
  return lineas.reduce((suma, linea) => suma + aCentimos(subtotal(linea)), 0) / 100
}

/** Artículos de la orden: unidades sumadas; cada producto por libra cuenta como uno. */
export function articulos(lineas: Pick<LineaOrden, "cantidad" | "unidad_venta">[]): number {
  return lineas.reduce((suma, l) => suma + (l.unidad_venta === "unidad" ? l.cantidad : 1), 0)
}

export type ResultadoCantidad = { ok: true; cantidad: number } | { ok: false; error: string }

/** RN-45 · Por unidad, enteros; por libra, hasta 2 decimales. Acepta coma decimal. */
export function leerCantidad(texto: string | number, unidad: UnidadVenta): ResultadoCantidad {
  const valor = typeof texto === "number" ? texto : Number(texto.trim().replace(",", "."))
  if (!Number.isFinite(valor) || valor <= 0) {
    return { ok: false, error: unidad === "libra" ? "Escribe el peso." : "Escribe la cantidad." }
  }
  if (unidad === "unidad" && !Number.isInteger(valor)) {
    return { ok: false, error: "Por unidad solo se venden cantidades enteras." }
  }
  if (Math.abs(valor * 100 - Math.round(valor * 100)) > 1e-6) {
    return { ok: false, error: "Como máximo 2 decimales." }
  }
  if (valor > 99_999) return { ok: false, error: "La cantidad es demasiado grande." }
  return { ok: true, cantidad: valor }
}

/** Añade un producto: si ya está en la orden suma la cantidad, si no, crea la línea al final. */
export function anadirALaOrden(orden: LineaOrden[], nueva: LineaOrden): LineaOrden[] {
  const existente = orden.find((l) => l.producto_id === nueva.producto_id)
  if (!existente) return [...orden, nueva]
  return orden.map((l) =>
    l.producto_id === nueva.producto_id ? { ...l, cantidad: aCentimos(l.cantidad + nueva.cantidad) / 100 } : l,
  )
}

export function cambiarCantidad(orden: LineaOrden[], productoId: string, cantidad: number): LineaOrden[] {
  if (cantidad <= 0) return orden.filter((l) => l.producto_id !== productoId)
  return orden.map((l) => (l.producto_id === productoId ? { ...l, cantidad } : l))
}

/** Vuelto a dar; null si lo recibido no alcanza o no se escribió. */
export function vuelto(total: number, recibido: number | null): number | null {
  if (recibido === null || !Number.isFinite(recibido)) return null
  const diferencia = aCentimos(recibido) - aCentimos(total)
  return diferencia >= 0 ? diferencia / 100 : null
}

/** "T1" y 14 → "T1-0014". */
export function numeroDeVenta(codigoEquipo: string, consecutivo: number): string {
  return `${codigoEquipo}-${String(consecutivo).padStart(4, "0")}`
}

/** Lo que escribe la persona en «Usuario o correo»: con @ es un correo; si no, un usuario de la tienda. */
export function correoDesdeUsuario(texto: string): string {
  const limpio = texto.trim().toLowerCase()
  return limpio.includes("@") ? limpio : `${limpio}@tienda.local`
}

/** Sin tildes y en minúsculas, igual que nombre_normalizado en la base. */
export function normalizarBusqueda(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim()
}
