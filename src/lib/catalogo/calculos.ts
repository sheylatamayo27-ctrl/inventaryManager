/**
 * Cálculos del catálogo que se muestran antes de guardar. Repiten exactamente
 * lo que hace la base de datos (private.aplicar_movimiento, RN-12 y RN-46),
 * para que lo que ve el admin coincida con lo que se guarda.
 */

const redondear = (valor: number, decimales: number) => {
  const factor = 10 ** decimales
  return Math.round(valor * factor) / factor
}

export type LineaParaCalcular = {
  modo: "unidades" | "paquetes"
  cantidad: number
  costo: number
  unidadesPorPaquete: number | null
  stockActual: number
  costoPromedio: number
}

export type LineaCalculada = {
  unidades: number
  costoUnitario: number
  subtotal: number
  costoPromedioNuevo: number
}

export function calcularLineaAbastecimiento(linea: LineaParaCalcular): LineaCalculada {
  const enPaquetes = linea.modo === "paquetes" && linea.unidadesPorPaquete
  const unidades = enPaquetes ? linea.cantidad * (linea.unidadesPorPaquete as number) : linea.cantidad
  const costoUnitario = enPaquetes ? redondear(linea.costo / (linea.unidadesPorPaquete as number), 4) : linea.costo

  const costoPromedioNuevo =
    linea.stockActual <= 0
      ? costoUnitario
      : redondear(
          (linea.stockActual * linea.costoPromedio + unidades * costoUnitario) / (linea.stockActual + unidades),
          4,
        )

  return {
    unidades,
    costoUnitario,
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
