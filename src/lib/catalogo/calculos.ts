/**
 * Cálculos del catálogo que se muestran antes de guardar. Repiten exactamente
 * lo que hace la base de datos (private.aplicar_movimiento, RN-12), para que
 * lo que ve el admin coincida con lo que se guarda.
 */

const redondear = (valor: number, decimales: number) => {
  const factor = 10 ** decimales
  return Math.round(valor * factor) / factor
}

/** Cantidad en unidades o libras, y costo por unidad o por libra. */
export type LineaParaCalcular = {
  cantidad: number
  costo: number
  stockActual: number
  costoPromedio: number
}

export type LineaCalculada = {
  subtotal: number
  costoPromedioNuevo: number
}

export function calcularLineaAbastecimiento(linea: LineaParaCalcular): LineaCalculada {
  const costoPromedioNuevo =
    linea.stockActual <= 0
      ? linea.costo
      : redondear(
          (linea.stockActual * linea.costoPromedio + linea.cantidad * linea.costo) / (linea.stockActual + linea.cantidad),
          4,
        )

  return {
    subtotal: redondear(linea.cantidad * linea.costo, 2),
    costoPromedioNuevo,
  }
}

/** Margen sobre el precio de venta: (precio − costo) ÷ precio. */
export function calcularMargen(precioVenta: number, costo: number): number | null {
  if (precioVenta <= 0 || costo <= 0) return null
  return (precioVenta - costo) / precioVenta
}

export function stockBajo(stockActual: number, stockMinimo: number): boolean {
  return stockMinimo > 0 && stockActual <= stockMinimo
}
