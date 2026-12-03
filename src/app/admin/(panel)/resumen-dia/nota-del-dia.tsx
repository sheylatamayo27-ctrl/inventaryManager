"use client"

import { Loader2 } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { guardarNotaDia } from "@/lib/operacion/acciones"

/** RF-19 · Nota del día: lo que pasó al cuadrar (faltó dinero, una transferencia pendiente…). */
export function NotaDelDia({
  fecha,
  nota,
  actualizada,
  llegadasDespues,
}: {
  fecha: string
  nota: string
  actualizada: string | null
  llegadasDespues: number
}) {
  const [texto, setTexto] = useState(nota)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()
  const cambiada = texto.trim() !== nota.trim()

  return (
    <section className="tarjeta flex flex-col gap-3 p-5" aria-labelledby="titulo-nota">
      <div>
        <h2 id="titulo-nota" className="text-lg font-semibold text-tinta">
          Nota del día
        </h2>
        <p className="text-sm text-musgo">
          {actualizada ? `Guardada el ${actualizada}.` : "Por ejemplo: «Cuadró. Faltaron 20 CUP por cambio»."}
        </p>
      </div>
      {llegadasDespues > 0 ? (
        <p className="rounded-lg bg-aviso-fondo px-3 py-2 text-sm text-aviso">
          {llegadasDespues === 1 ? "Llegó 1 venta" : `Llegaron ${llegadasDespues} ventas`} después de escribir la nota. Revisa el cuadre.
        </p>
      ) : null}
      <label htmlFor="nota-dia" className="sr-only">
        Nota del día
      </label>
      <Textarea id="nota-dia" rows={3} maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} />
      {error ? <AvisoError>{error}</AvisoError> : null}
      <Button
        className="self-end"
        disabled={pendiente || !cambiada || texto.trim().length === 0}
        onClick={() =>
          iniciar(async () => {
            setError(null)
            const resultado = await guardarNotaDia(fecha, texto)
            if (!resultado.ok) return setError(resultado.error)
            toast.success("Nota guardada")
          })
        }
      >
        {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        Guardar nota
      </Button>
    </section>
  )
}
