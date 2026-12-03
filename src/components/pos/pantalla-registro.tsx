"use client"

import { LoaderCircle, TabletSmartphone } from "lucide-react"
import { useState } from "react"

import { useEnLinea } from "@/lib/pos/hooks"
import { registrarTablet } from "@/lib/pos/operaciones"
import { AvisoErrorPos, BotonPrincipalPos, CampoContrasenaPos, CampoPos } from "./campo-pos"
import { PantallaCentrada } from "./pantalla-centrada"

/** F1 · El administrador registra esta tablet una sola vez, con internet. */
export function PantallaRegistro() {
  const enLinea = useEnLinea()
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function registrar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = new FormData(evento.currentTarget)
    setError(null)
    setGuardando(true)
    const resultado = await registrarTablet({
      correo: String(formulario.get("correo") ?? ""),
      contrasena: String(formulario.get("contrasena") ?? ""),
      nombreEquipo: String(formulario.get("equipo") ?? ""),
    })
    setGuardando(false)
    if (!resultado.ok) setError(resultado.error)
    else navigator.serviceWorker?.controller?.postMessage({ tipo: "GUARDAR_POS" })
  }

  return (
    <PantallaCentrada>
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brote text-bosque" aria-hidden>
          <TabletSmartphone className="size-6" />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.45rem] font-semibold text-tinta">Registrar esta tablet</h1>
          <p className="text-musgo">
            Solo se hace una vez. El administrador entra con su correo y le pone un nombre a la tablet. Después cada
            dependiente entra con su usuario.
          </p>
        </div>
      </div>

      <form onSubmit={registrar} className="flex flex-col gap-4">
        <CampoPos id="correo" name="correo" etiqueta="Correo del administrador" type="email" autoComplete="username" required />
        <CampoContrasenaPos id="contrasena" name="contrasena" etiqueta="Contraseña" autoComplete="current-password" required />
        <CampoPos
          id="equipo"
          name="equipo"
          etiqueta="Nombre de esta tablet"
          placeholder="Por ejemplo, Tablet mostrador"
          maxLength={60}
          minLength={2}
          required
        />
        {!enLinea ? <AvisoErrorPos>Para registrar la tablet hace falta internet.</AvisoErrorPos> : null}
        {error ? <AvisoErrorPos>{error}</AvisoErrorPos> : null}
        <BotonPrincipalPos type="submit" disabled={guardando || !enLinea}>
          {guardando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          {guardando ? "Registrando…" : "Registrar tablet"}
        </BotonPrincipalPos>
      </form>
    </PantallaCentrada>
  )
}
