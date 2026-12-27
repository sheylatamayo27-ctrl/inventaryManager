"use client"

import { useLiveQuery } from "dexie-react-hooks"
import { useEffect, useMemo, useState, useSyncExternalStore } from "react"

import { fechaTienda } from "@/lib/formato"
import { bd, leerMeta, type ProductoLocal, type UsuarioLocal, type VentaLocal } from "./bd-local"

/**
 * Lecturas reactivas de la base local: la pantalla se actualiza sola cuando
 * cambia algo (una venta nueva, una descarga del servidor).
 */

export type EstadoTablet =
  | { fase: "cargando" }
  | { fase: "sin-registrar" }
  | { fase: "baja" }
  | { fase: "sin-sesion"; codigo: string; nombreEquipo: string }
  | { fase: "lista"; usuario: UsuarioLocal; codigo: string; nombreEquipo: string }

export function useEstadoTablet(): EstadoTablet {
  return (
    useLiveQuery(async (): Promise<EstadoTablet> => {
      const [equipo, baja, sesion] = await Promise.all([leerMeta("equipo"), leerMeta("baja"), leerMeta("sesion")])
      if (!equipo) return { fase: "sin-registrar" }
      if (baja) return { fase: "baja" }
      const usuario = sesion ? await bd().usuarios.get(sesion) : undefined
      if (!usuario || !usuario.activo) return { fase: "sin-sesion", codigo: equipo.codigo, nombreEquipo: equipo.nombre }
      return { fase: "lista", usuario, codigo: equipo.codigo, nombreEquipo: equipo.nombre }
    }) ?? { fase: "cargando" }
  )
}

export function useConfiguracion() {
  return useLiveQuery(() => leerMeta("configuracion")) ?? { nombre_tienda: "Mi tienda" }
}

/**
 * Stock que muestra el POS = stock oficial − lo vendido o sacado en esta tablet
 * que el servidor todavía no ha descontado (sección 11.4).
 */
export function useStockPendiente(): Map<string, number> {
  return (
    useLiveQuery(async () => {
      const ultimaDescarga = (await leerMeta("ultima_descarga")) ?? ""
      const noDescontada = (o: { estado: string; registrado_en?: string }) =>
        o.estado === "pendiente" || o.estado === "error" || (o.estado === "sincronizada" && (o.registrado_en ?? "") > ultimaDescarga)

      const descuento = new Map<string, number>()
      const sumar = (id: string, cantidad: number) =>
        descuento.set(id, Math.round(((descuento.get(id) ?? 0) + cantidad) * 100) / 100)

      const hace2Dias = new Date(Date.now() - 2 * 86_400_000).toISOString()
      const [ventas, salidas] = await Promise.all([
        bd().ventas.where("ocurrido_en").above(hace2Dias).toArray(),
        bd().salidas.toArray(),
      ])
      for (const venta of ventas.filter(noDescontada)) for (const l of venta.lineas) sumar(l.producto_id, l.cantidad)
      for (const salida of salidas.filter(noDescontada)) sumar(salida.producto_id, salida.cantidad)
      return descuento
    }) ?? new Map()
  )
}

export type ProductoVisible = ProductoLocal & { disponible: number }

export function useCatalogo() {
  const productos = useLiveQuery(() => bd().productos.toArray())
  const categorias = useLiveQuery(() => bd().categorias.orderBy("orden").toArray())
  const pendiente = useStockPendiente()

  const activas = useMemo(() => (categorias ?? []).filter((c) => c.activa), [categorias])
  const visibles = useMemo<ProductoVisible[]>(() => {
    const idsActivas = new Set(activas.map((c) => c.id))
    return (productos ?? [])
      .filter((p) => p.activo && idsActivas.has(p.categoria_id))
      .map((p) => ({ ...p, disponible: Math.round((p.stock_actual - (pendiente.get(p.id) ?? 0)) * 100) / 100 }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
  }, [productos, activas, pendiente])

  return { productos: visibles, categorias: activas, cargando: productos === undefined || categorias === undefined }
}

/**
 * Acceso rápido de la pantalla de venta: los productos que más dinero dejaron en las
 * ventas guardadas en esta tablet (se guardan los últimos 7 días). Funciona sin
 * internet. Las ventas anuladas no cuentan. Vacío si aún no hay ventas.
 */
export function useMasVendidos(cuantos = 12): string[] {
  const ventas = useLiveQuery(() => bd().ventas.toArray())
  return useMemo(() => {
    const importe = new Map<string, number>()
    for (const venta of ventas ?? []) {
      if (venta.estado === "anulada") continue
      for (const linea of venta.lineas) importe.set(linea.producto_id, (importe.get(linea.producto_id) ?? 0) + linea.subtotal)
    }
    return [...importe.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, cuantos)
      .map(([id]) => id)
  }, [ventas, cuantos])
}

/** RF-15 · Ventas del día de una persona en esta tablet, de la más reciente a la más antigua. */
export function useVentasDeHoy(vendedorId: string | undefined): VentaLocal[] | undefined {
  const hoy = useHoy()
  return useLiveQuery(async () => {
    if (!vendedorId) return []
    const ventas = await bd().ventas.where("[vendedor_id+fecha]").equals([vendedorId, hoy]).toArray()
    return ventas.sort((a, b) => b.ocurrido_en.localeCompare(a.ocurrido_en))
  }, [vendedorId, hoy])
}

/** Fecha de hoy en la tienda; cambia sola a medianoche. */
export function useHoy(): string {
  const [hoy, setHoy] = useState(() => fechaTienda(new Date()))
  useEffect(() => {
    const id = setInterval(() => setHoy(fechaTienda(new Date())), 60_000)
    return () => clearInterval(id)
  }, [])
  return hoy
}

// Conexión ------------------------------------------------------------------------

function suscribirConexion(aviso: () => void) {
  window.addEventListener("online", aviso)
  window.addEventListener("offline", aviso)
  return () => {
    window.removeEventListener("online", aviso)
    window.removeEventListener("offline", aviso)
  }
}

export function useEnLinea(): boolean {
  return useSyncExternalStore(
    suscribirConexion,
    () => navigator.onLine,
    () => true,
  )
}

export type EstadoSincronizacion = { pendientes: number; conError: number; desfaseReloj: number }

export function useEstadoSincronizacion(): EstadoSincronizacion {
  return (
    useLiveQuery(async () => {
      const [pendientes, conError, desfaseReloj] = await Promise.all([
        bd().cola.where("estado").equals("pendiente").count(),
        bd().cola.where("estado").equals("error").count(),
        leerMeta("desfase_reloj"),
      ])
      return { pendientes, conError, desfaseReloj: desfaseReloj ?? 0 }
    }) ?? { pendientes: 0, conError: 0, desfaseReloj: 0 }
  )
}
