"use client"

import { Loader2 } from "lucide-react"
import { useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cambiarMiContrasena } from "@/lib/operacion/acciones"

/** RF-48 · El admin cambia su contraseña. Pide la actual para confirmar que es él. */
export function FormularioContrasena({ correo }: { correo: string }) {
  const formulario = useRef<HTMLFormElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()

  function guardar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = new FormData(evento.currentTarget)
    const actual = String(datos.get("actual") ?? "")
    const nueva = String(datos.get("nueva") ?? "")
    const repetida = String(datos.get("repetida") ?? "")
    setError(null)
    if (nueva !== repetida) return setError("Las dos contraseñas nuevas no coinciden.")
    iniciar(async () => {
      const resultado = await cambiarMiContrasena(actual, nueva)
      if (!resultado.ok) return setError(resultado.error)
      formulario.current?.reset()
      toast.success("Contraseña cambiada. En las tablets entra una vez con internet usando la nueva.")
    })
  }

  return (
    <form ref={formulario} onSubmit={guardar} className="tarjeta flex h-fit flex-col gap-5 p-5 sm:p-6" aria-labelledby="titulo-cuenta">
      <div>
        <h2 id="titulo-cuenta" className="text-lg font-semibold text-tinta">
          Tu contraseña
        </h2>
        <p className="text-musgo">Entras con {correo}.</p>
      </div>
      <input type="email" name="correo" autoComplete="username" value={correo} readOnly hidden />
      <Campo id="actual" etiqueta="Contraseña actual">
        <Input id="actual" name="actual" type="password" autoComplete="current-password" required />
      </Campo>
      <Campo id="nueva" etiqueta="Contraseña nueva" ayuda="Al menos 8 caracteres.">
        <Input id="nueva" name="nueva" type="password" autoComplete="new-password" minLength={8} required />
      </Campo>
      <Campo id="repetida" etiqueta="Repite la contraseña nueva">
        <Input id="repetida" name="repetida" type="password" autoComplete="new-password" minLength={8} required />
      </Campo>
      {error ? <AvisoError>{error}</AvisoError> : null}
      <Button type="submit" className="self-end" disabled={pendiente}>
        {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        Cambiar contraseña
      </Button>
    </form>
  )
}
