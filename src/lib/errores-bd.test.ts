import { describe, expect, it } from "vitest"

import { MENSAJE_ERROR_GENERICO, mensajeErrorBD } from "./errores-bd"

describe("mensajes de error de la base de datos", () => {
  it("reconoce el nombre duplicado por su restricción", () => {
    const error = {
      code: "23505",
      message: 'duplicate key value violates unique constraint "productos_nombre_activo_unico"',
    }
    expect(mensajeErrorBD(error)).toBe("Ya hay un producto activo con ese nombre.")
  })

  it("explica por qué no se puede borrar una categoría", () => {
    const conProductos = {
      code: "23503",
      message:
        'update or delete on table "categorias" violates foreign key constraint "productos_categoria_id_fkey" on table "productos"',
    }
    const enUnConteo = {
      code: "23503",
      message:
        'update or delete on table "categorias" violates foreign key constraint "conteos_categoria_id_fkey" on table "conteos"',
    }
    expect(mensajeErrorBD(conProductos)).toMatch(/tiene productos/)
    expect(mensajeErrorBD(enUnConteo)).toMatch(/conteo físico/)
  })

  it("traduce los códigos de las funciones RPC", () => {
    expect(mensajeErrorBD({ code: "P0001", message: "CANTIDAD_DEBE_SER_ENTERA" })).toMatch(/número entero/)
  })

  it("trata la falta de permiso", () => {
    expect(mensajeErrorBD({ code: "42501", message: "permission denied for table productos" })).toMatch(/permiso/)
  })

  it("cualquier otro error da un mensaje genérico útil", () => {
    expect(mensajeErrorBD({ code: "XX000", message: "algo raro" })).toBe(MENSAJE_ERROR_GENERICO)
    expect(mensajeErrorBD(null)).toBe(MENSAJE_ERROR_GENERICO)
  })
})
