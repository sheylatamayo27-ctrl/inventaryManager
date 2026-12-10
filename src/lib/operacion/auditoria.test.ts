import { describe, expect, it } from "vitest"

import { describirAuditoria } from "./auditoria"

const sinProducto = () => "Arroz"

describe("auditoría en lenguaje claro", () => {
  it("explica un cambio de precio", () => {
    const r = describirAuditoria(
      {
        tabla: "productos",
        accion: "update",
        antes: { nombre: "Pollo", precio_venta: 340, actualizado_en: "a", activo: true },
        despues: { nombre: "Pollo", precio_venta: 360, actualizado_en: "b", activo: true },
      },
      sinProducto,
    )
    expect(r).toEqual({ accion: "Editó el producto «Pollo»", detalle: "precio: 340 → 360" })
  })

  it("explica una venta anulada con su motivo", () => {
    const r = describirAuditoria(
      {
        tabla: "ventas",
        accion: "update",
        antes: { estado: "completada", numero: "T1-0004", total: 582 },
        despues: { estado: "anulada", numero: "T1-0004", total: 582, motivo_anulacion: "Producto equivocado" },
      },
      sinProducto,
    )
    expect(r).toEqual({ accion: "Anuló la venta T1-0004 (582 CUP)", detalle: "Producto equivocado" })
  })

  it("distingue desactivar a una persona y cambiarle la contraseña", () => {
    const base = { nombre: "María", rol: "dependiente", activo: true, version_contrasena: 1 }
    expect(describirAuditoria({ tabla: "perfiles", accion: "update", antes: base, despues: { ...base, activo: false } }, sinProducto).accion).toBe(
      "Desactivó a María",
    )
    expect(
      describirAuditoria({ tabla: "perfiles", accion: "update", antes: base, despues: { ...base, version_contrasena: 2 } }, sinProducto).accion,
    ).toBe("Cambió la contraseña de María")
  })

  it("nombra el producto de un ajuste suelto", () => {
    const r = describirAuditoria(
      { tabla: "movimientos", accion: "insert", antes: null, despues: { producto_id: "x", cantidad: -2, motivo: "Rotura no registrada" } },
      sinProducto,
    )
    expect(r).toEqual({ accion: "Ajustó el stock de Arroz (-2)", detalle: "Rotura no registrada" })
  })
  it("una entrada de mercancía enlaza a su detalle", () => {
    const r = describirAuditoria(
      { tabla: "abastecimientos", accion: "insert", antes: null, despues: { total: 3950, proveedor: "Mayorista" }, registro_id: "abc" },
      sinProducto,
    )
    expect(r).toEqual({
      accion: "Registró una entrada de mercancía (3950 CUP)",
      detalle: "Proveedor: Mayorista",
      enlace: "/admin/entradas/abc",
    })
  })
})
