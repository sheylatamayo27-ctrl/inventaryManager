"use client"

import { Eye, EyeOff, CircleAlert } from "lucide-react"
import { useActionState, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { iniciarSesionPanel, type EstadoAcceso } from "@/lib/auth/acciones"

const ESTADO_INICIAL: EstadoAcceso = {}

export function FormularioAcceso() {
  const [estado, accion, enviando] = useActionState(iniciarSesionPanel, ESTADO_INICIAL)
  const [mostrarContrasena, setMostrarContrasena] = useState(false)

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="correo">Correo</Label>
        <Input
          id="correo"
          name="correo"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          defaultValue={estado.correo}
          aria-invalid={Boolean(estado.error)}
          aria-describedby={estado.error ? "error-acceso" : undefined}
          className="h-11 bg-white px-3 text-base"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="contrasena">Contraseña</Label>
        <div className="relative">
          <Input
            id="contrasena"
            name="contrasena"
            type={mostrarContrasena ? "text" : "password"}
            autoComplete="current-password"
            required
            aria-invalid={Boolean(estado.error)}
            aria-describedby={estado.error ? "error-acceso" : undefined}
            className="h-11 bg-white px-3 pr-12 text-base"
          />
          <button
            type="button"
            onClick={() => setMostrarContrasena((visible) => !visible)}
            aria-label={mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={mostrarContrasena}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-musgo hover:text-tinta"
          >
            {mostrarContrasena ? <EyeOff className="size-[1.1rem]" /> : <Eye className="size-[1.1rem]" />}
          </button>
        </div>
      </div>

      <div aria-live="polite" className="min-h-0">
        {estado.error ? (
          <p
            id="error-acceso"
            className="flex items-start gap-2 rounded-lg bg-error-fondo px-3 py-2.5 text-sm text-error"
          >
            <CircleAlert className="mt-px size-4 shrink-0" aria-hidden />
            {estado.error}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={enviando} className="h-11 text-[0.95rem] font-semibold">
        {enviando ? "Entrando…" : "Entrar al panel"}
      </Button>
    </form>
  )
}
