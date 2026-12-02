import { z } from "zod"

export const esquemaAccesoPanel = z.object({
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Escribe un correo válido, por ejemplo nombre@correo.com." })),
  contrasena: z.string().min(1, { error: "Escribe la contraseña." }),
})

export type DatosAccesoPanel = z.infer<typeof esquemaAccesoPanel>
