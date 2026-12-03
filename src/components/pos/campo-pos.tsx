"use client"

import { Eye, EyeOff } from "lucide-react"
import { useState, type ComponentProps } from "react"

import { cn } from "@/lib/utils"

/** Campo grande para el dedo, con su etiqueta siempre visible. */
export function CampoPos({ etiqueta, id, className, ...props }: ComponentProps<"input"> & { etiqueta: string; id: string }) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1.5">
      <span className="font-medium text-tinta">{etiqueta}</span>
      <input
        id={id}
        className={cn(
          "h-14 rounded-xl border border-input bg-white px-4 text-lg text-tinta outline-none placeholder:text-musgo/70 focus-visible:border-bosque focus-visible:ring-3 focus-visible:ring-bosque/20",
          className,
        )}
        {...props}
      />
    </label>
  )
}

export function CampoContrasenaPos({ id, etiqueta, ...props }: ComponentProps<"input"> & { etiqueta: string; id: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-medium text-tinta">
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          className="h-14 w-full rounded-xl border border-input bg-white pr-14 pl-4 text-lg text-tinta outline-none focus-visible:border-bosque focus-visible:ring-3 focus-visible:ring-bosque/20"
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute inset-y-0 right-0 grid w-14 place-items-center rounded-r-xl text-musgo hover:text-tinta"
        >
          {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </div>
    </div>
  )
}

export function BotonPrincipalPos({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "flex h-14 items-center justify-center gap-2 rounded-xl bg-bosque px-6 text-lg font-semibold text-white shadow-principal transition-colors hover:bg-hoja active:bg-hoja disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function AvisoErrorPos({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-error-fondo px-4 py-3 text-error">
      {children}
    </p>
  )
}
