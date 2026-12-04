/**
 * Cálculos de las estadísticas que se hacen en pantalla a partir de lo que
 * devuelve la base. Sin efectos: se prueban aparte.
 */

/** Variación frente al periodo anterior; null si antes no había nada con qué comparar. */
export function variacion(actual: number, anterior: number): number | null {
  if (anterior === 0) return actual === 0 ? 0 : null
  return (actual - anterior) / Math.abs(anterior)
}

export function margen(ganancia: number, facturacion: number): number | null {
  return facturacion > 0 ? ganancia / facturacion : null
}

/** Convierte filas en CSV para Excel en español (separador «;», coma decimal). */
export function aCsv(cabecera: string[], filas: (string | number | null)[][]): string {
  const celda = (valor: string | number | null) => {
    if (valor === null) return '""'
    let texto = typeof valor === "number" ? String(valor).replace(".", ",") : valor
    if (typeof valor === "string" && /^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`
    return `"${texto.replaceAll('"', '""')}"`
  }
  return `﻿${[cabecera, ...filas].map((fila) => fila.map(celda).join(";")).join("\r\n")}\r\n`
}
