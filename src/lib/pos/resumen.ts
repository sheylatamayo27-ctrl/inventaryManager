import type { VentaLocal } from "./bd-local"
import { aCentimos } from "./venta"

/** Total vendido: las ventas anuladas por el admin no cuentan. */
export function totalVendido(ventas: Pick<VentaLocal, "total" | "estado">[]) {
  const validas = ventas.filter((v) => v.estado !== "anulada")
  return {
    importe: validas.reduce((suma, v) => suma + aCentimos(v.total), 0) / 100,
    cantidad: validas.length,
  }
}
