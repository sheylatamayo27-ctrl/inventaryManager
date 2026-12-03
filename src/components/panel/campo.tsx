import { CircleAlert } from "lucide-react"
import type { ReactNode } from "react"

import { Label } from "@/components/ui/label"

/** Campo de formulario: etiqueta, control, ayuda y error, siempre en el mismo orden. */
export function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  opcional,
  children,
}: {
  id: string
  etiqueta: string
  error?: string
  ayuda?: ReactNode
  opcional?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-[0.92rem]">
        {etiqueta}
        {opcional ? <span className="font-normal text-musgo">(opcional)</span> : null}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-error">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : ayuda ? (
        <p id={`${id}-ayuda`} className="text-sm text-musgo">
          {ayuda}
        </p>
      ) : null}
    </div>
  )
}

export function AvisoError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg bg-error-fondo px-3 py-2.5 text-sm text-error">
      <CircleAlert className="mt-px size-4 shrink-0" aria-hidden />
      {children}
    </p>
  )
}
