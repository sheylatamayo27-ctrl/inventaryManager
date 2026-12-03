import { describe, expect, it } from "vitest"

import { calcularLineaAbastecimiento, calcularMargen, stockBajo } from "./calculos"

describe("línea de abastecimiento (igual que la base de datos)", () => {
  it("convierte paquetes a unidades y costo por unidad (RN-46)", () => {
    const linea = calcularLineaAbastecimiento({
      modo: "paquetes",
      cantidad: 2,
      costo: 500,
      unidadesPorPaquete: 10,
      stockActual: 0,
      costoPromedio: 0,
    })
    expect(linea).toEqual({ unidades: 20, costoUnitario: 50, subtotal: 1000, costoPromedioNuevo: 50 })
  })

  it("promedia el costo con lo que ya había (RN-12)", () => {
    const linea = calcularLineaAbastecimiento({
      modo: "unidades",
      cantidad: 10,
      costo: 120,
      unidadesPorPaquete: null,
      stockActual: 30,
      costoPromedio: 100,
    })
    expect(linea.costoPromedioNuevo).toBe(105)
  })

  it("con stock en cero o negativo, el costo pasa a ser el de la compra", () => {
    const linea = calcularLineaAbastecimiento({
      modo: "unidades",
      cantidad: 40.5,
      costo: 300,
      unidadesPorPaquete: null,
      stockActual: -2,
      costoPromedio: 280,
    })
    expect(linea.costoPromedioNuevo).toBe(300)
    expect(linea.subtotal).toBe(12150)
  })
})

describe("margen y stock bajo", () => {
  it("calcula el margen sobre el precio", () => {
    expect(calcularMargen(100, 75)).toBe(0.25)
    expect(calcularMargen(100, 0)).toBeNull()
  })

  it("avisa cuando el stock llega al mínimo, pero no si no hay mínimo", () => {
    expect(stockBajo(5, 5)).toBe(true)
    expect(stockBajo(6, 5)).toBe(false)
    expect(stockBajo(0, 0)).toBe(false)
  })
})
