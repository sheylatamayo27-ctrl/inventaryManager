import { describe, expect, it } from "vitest"

import {
  anadirALaOrden,
  articulos,
  cambiarCantidad,
  correoDesdeUsuario,
  leerCantidad,
  numeroDeVenta,
  subtotal,
  totalOrden,
  vuelto,
  type LineaOrden,
} from "./venta"

const salchichas: LineaOrden = { producto_id: "s", nombre: "Salchichas", unidad_venta: "unidad", precio_unitario: 80, cantidad: 3 }
const pollo: LineaOrden = { producto_id: "p", nombre: "Pollo", unidad_venta: "libra", precio_unitario: 340, cantidad: 1.37 }

describe("total de la orden", () => {
  it("redondea cada línea a céntimos como la base", () => {
    expect(subtotal(pollo)).toBe(465.8)
    expect(totalOrden([salchichas, pollo])).toBe(705.8)
  })

  it("no acumula errores de coma flotante", () => {
    const lineas = Array.from({ length: 10 }, () => ({ cantidad: 1, precio_unitario: 0.1 }))
    expect(totalOrden(lineas)).toBe(1)
    expect(subtotal({ cantidad: 2.35, precio_unitario: 3.33 })).toBe(7.83)
  })

  it("cuenta unidades y un artículo por producto pesado", () => {
    expect(articulos([salchichas, pollo])).toBe(4)
  })
})

describe("cantidades", () => {
  it("por unidad solo enteros", () => {
    expect(leerCantidad("2", "unidad")).toEqual({ ok: true, cantidad: 2 })
    expect(leerCantidad("1,5", "unidad").ok).toBe(false)
  })

  it("por libra hasta 2 decimales, con coma", () => {
    expect(leerCantidad("2,35", "libra")).toEqual({ ok: true, cantidad: 2.35 })
    expect(leerCantidad("2.355", "libra").ok).toBe(false)
    expect(leerCantidad("0", "libra").ok).toBe(false)
    expect(leerCantidad("", "libra").ok).toBe(false)
  })
})

describe("orden", () => {
  it("tocar dos veces el mismo producto suma", () => {
    const orden = anadirALaOrden(anadirALaOrden([], { ...salchichas, cantidad: 1 }), { ...salchichas, cantidad: 1 })
    expect(orden).toHaveLength(1)
    expect(orden[0].cantidad).toBe(2)
  })

  it("los pesos se suman sin errores de redondeo", () => {
    const orden = anadirALaOrden([{ ...pollo, cantidad: 0.1 }], { ...pollo, cantidad: 0.2 })
    expect(orden[0].cantidad).toBe(0.3)
  })

  it("cantidad 0 quita la línea", () => {
    expect(cambiarCantidad([salchichas, pollo], "s", 0)).toEqual([pollo])
  })
})

describe("cobro", () => {
  it("calcula el vuelto solo si alcanza", () => {
    expect(vuelto(705.8, 1000)).toBe(294.2)
    expect(vuelto(705.8, 700)).toBeNull()
    expect(vuelto(705.8, null)).toBeNull()
  })

  it("numera las ventas por tablet", () => {
    expect(numeroDeVenta("T1", 14)).toBe("T1-0014")
  })

  it("convierte el usuario en correo interno", () => {
    expect(correoDesdeUsuario(" Maria ")).toBe("maria@tienda.local")
    expect(correoDesdeUsuario("Dueno@Gmail.com")).toBe("dueno@gmail.com")
  })
})
