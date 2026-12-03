"use client"

import { LoaderCircle } from "lucide-react"
import { useState } from "react"

import { iniciarSesion } from "@/lib/pos/operaciones"
import { EstadoConexion } from "./barra-pos"
import { AvisoErrorPos, BotonPrincipalPos, CampoContrasenaPos, CampoPos } from "./campo-pos"
import { PantallaCentrada } from "./pantalla-centrada"

/** RF-46 · Entrar a vender: «Usuario o correo» y contraseña, con o sin internet. */
export function PantallaEntrar({ codigo, nombreEquipo }: { codigo: string; nombreEquipo: string }) {
  const [error, setError] = useState<string | null>(null)
  const [entrando, setEntrando] = useState(false)

  async function entrar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const formulario = new FormData(evento.currentTarget)
    setError(null)
    setEntrando(true)
    const resultado = await iniciarSesion(String(formulario.get("usuario") ?? ""), String(formulario.get("contrasena") ?? ""))
    setEntrando(false)
    if (!resultado.ok) setError(resultado.error)
  }

  return (
    <PantallaCentrada
      pie={
        <p className="text-center text-sm text-musgo">
          {nombreEquipo} · {codigo}
        </p>
      }
    >
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-[1.6rem] font-semibold text-tinta">Entrar a vender</h1>
        <EstadoConexion />
      </div>
      <form onSubmit={entrar} className="flex flex-col gap-4">
        <CampoPos
          id="usuario"
          name="usuario"
          etiqueta="Usuario o correo"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <CampoContrasenaPos id="contrasena" name="contrasena" etiqueta="Contraseña" autoComplete="current-password" required />
        {error ? <AvisoErrorPos>{error}</AvisoErrorPos> : null}
        <BotonPrincipalPos type="submit" disabled={entrando}>
          {entrando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          {entrando ? "Entrando…" : "Entrar"}
        </BotonPrincipalPos>
      </form>
    </PantallaCentrada>
  )
}
