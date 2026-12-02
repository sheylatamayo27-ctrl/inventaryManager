import { describe, expect, it } from "vitest"

import { MENSAJE_SIN_CONEXION, mensajeErrorDeAcceso } from "./errores"

describe("mensajes de error del acceso", () => {
  it("traduce las credenciales incorrectas", () => {
    expect(mensajeErrorDeAcceso("invalid_credentials")).toBe("El correo o la contraseña no son correctos.")
  })

  it("un error desconocido o sin código se trata como falta de conexión", () => {
    expect(mensajeErrorDeAcceso("algo_raro")).toBe(MENSAJE_SIN_CONEXION)
    expect(mensajeErrorDeAcceso(undefined)).toBe(MENSAJE_SIN_CONEXION)
  })
})
