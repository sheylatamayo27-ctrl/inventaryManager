"use client"

import { Loader2 } from "lucide-react"
import { useState, useTransition, type ReactNode } from "react"
import { toast } from "sonner"

import { AvisoError } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { Resultado } from "@/lib/operacion/acciones"

/**
 * Anular con motivo obligatorio: muestra qué vuelve al stock y pide confirmar.
 * Lo usan las ventas (RF-44) y las salidas (RF-30).
 */
export function DialogoAnular({
  titulo,
  boton,
  resumen,
  textoConfirmar,
  mensajeExito,
  accion,
}: {
  titulo: string
  boton: string
  resumen: ReactNode
  textoConfirmar: string
  mensajeExito: string
  accion: (motivo: string) => Promise<Resultado>
}) {
  const [abierto, setAbierto] = useState(false)
  const [motivo, setMotivo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()

  function confirmar() {
    setError(null)
    if (motivo.trim().length < 3) return setError("Escribe el motivo (al menos 3 caracteres).")
    iniciar(async () => {
      const resultado = await accion(motivo)
      if (!resultado.ok) return setError(resultado.error)
      toast.success(mensajeExito)
      setAbierto(false)
      setMotivo("")
    })
  }

  return (
    <Dialog open={abierto} onOpenChange={(valor) => !pendiente && setAbierto(valor)}>
      <DialogTrigger asChild>
        <Button variant="outline" className="border-error/40 text-error hover:bg-error-fondo hover:text-error">
          {boton}
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-4 sm:max-w-md">
        <div className="flex flex-col gap-1">
          <DialogTitle className="text-xl">{titulo}</DialogTitle>
          <DialogDescription className="text-base">No se puede deshacer. Queda registrado quién la anuló y por qué.</DialogDescription>
        </div>
        <div className="rounded-xl border border-linea bg-papel/60 p-3 text-sm">{resumen}</div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="motivo-anulacion">Motivo</Label>
          <Textarea
            id="motivo-anulacion"
            rows={3}
            maxLength={300}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Por ejemplo, producto equivocado"
          />
        </div>
        {error ? <AvisoError>{error}</AvisoError> : null}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)} disabled={pendiente}>
            No anular
          </Button>
          <Button onClick={confirmar} disabled={pendiente} className="bg-error text-white hover:bg-error/90">
            {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {textoConfirmar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
