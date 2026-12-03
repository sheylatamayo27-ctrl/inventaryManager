import type { FiltroKardex } from "@/lib/catalogo/consultas"
import { inicioDelDiaEnTienda, restarDias } from "@/lib/formato"
import type { Enum } from "@/lib/supabase/database.types"

export type TipoMovimiento = Enum<"tipo_movimiento">

export const ETIQUETA_MOVIMIENTO: Record<TipoMovimiento, string> = {
  entrada: "Entrada",
  venta: "Venta",
  salida: "Salida",
  reversion_venta: "Venta anulada",
  reversion_salida: "Salida anulada",
  ajuste: "Ajuste",
}

export const FILTROS_MOVIMIENTO: { valor: TipoMovimiento | ""; etiqueta: string }[] = [
  { valor: "", etiqueta: "Todos" },
  { valor: "entrada", etiqueta: "Entradas" },
  { valor: "venta", etiqueta: "Ventas" },
  { valor: "salida", etiqueta: "Salidas" },
  { valor: "ajuste", etiqueta: "Ajustes" },
  { valor: "reversion_venta", etiqueta: "Ventas anuladas" },
  { valor: "reversion_salida", etiqueta: "Salidas anuladas" },
]

export function esTipoMovimiento(valor: unknown): valor is TipoMovimiento {
  return typeof valor === "string" && valor in ETIQUETA_MOVIMIENTO
}

export function esFechaIso(valor: unknown): valor is string {
  return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)
}

type Parametro = string | string[] | null | undefined

/**
 * Filtros del kardex leídos de la URL (lo que no sea válido se ignora). Las
 * fechas son días de la tienda; «hasta» incluye el día completo.
 */
export function filtrosDeKardex(parametros: { tipo?: Parametro; desde?: Parametro; hasta?: Parametro }) {
  const tipo = esTipoMovimiento(parametros.tipo) ? parametros.tipo : undefined
  const desde = esFechaIso(parametros.desde) ? parametros.desde : undefined
  const hasta = esFechaIso(parametros.hasta) ? parametros.hasta : undefined
  const filtro: FiltroKardex = {
    tipo,
    desde: desde ? inicioDelDiaEnTienda(desde) : undefined,
    hasta: hasta ? inicioDelDiaEnTienda(restarDias(hasta, -1)) : undefined,
  }
  return { tipo, desde, hasta, filtro }
}
