import { describe, expect, it } from "vitest"

import { esquemaAccesoPanel } from "./esquemas"

describe("formulario de acceso al panel", () => {
  it("normaliza el correo a minúsculas y sin espacios", () => {
    const datos = esquemaAccesoPanel.parse({ correo: "  Dueno@Correo.COM ", contrasena: "x" })
    expect(datos.correo).toBe("dueno@correo.com")
  })

  it("rechaza un correo mal escrito con un mensaje claro", () => {
    const resultado = esquemaAccesoPanel.safeParse({ correo: "dueno", contrasena: "x" })
    expect(resultado.success).toBe(false)
    expect(resultado.error?.issues[0]?.message).toMatch(/correo válido/)
  })

  it("exige la contraseña", () => {
    const resultado = esquemaAccesoPanel.safeParse({ correo: "a@b.com", contrasena: "" })
    expect(resultado.error?.issues[0]?.message).toBe("Escribe la contraseña.")
  })
})
