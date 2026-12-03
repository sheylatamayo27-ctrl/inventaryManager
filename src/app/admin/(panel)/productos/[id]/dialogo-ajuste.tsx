"use client"

import { Loader2, SlidersHorizontal } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatearCantidad } from "@/lib/formato"
import { registrarAjuste } from "@/lib/operacion/acciones"
import { leerCantidad } from "@/lib/pos/venta"

/** RF-33 · Ajuste suelto: el stock pasa a ser lo que hay de verdad, con un motivo. */
export function DialogoAjuste({
  productoId,
  unidad,
  stockActual,
}: {
  productoId: string
  unidad: "unidad" | "libra"
  stockActual: number
}) {
  const [abierto, setAbierto] = useState(false)
  const [cantidad, setCantidad] = useState("")
  const [motivo, setMotivo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()

  const esCero = /^0+([,.]0*)?$/.test(cantidad.trim())
  const lectura = esCero ? ({ ok: true, cantidad: 0 } as const) : leerCantidad(cantidad, unidad)
  const diferencia = lectura.ok ? Math.round((lectura.cantidad - stockActual) * 100) / 100 : null

  function guardar() {
    setError(null)
    if (!lectura.ok) return setError(cantidad.trim() ? lectura.error : "Escribe la cantidad que hay de verdad.")
    if (motivo.trim().length < 3) return setError("Escribe el motivo (al menos 3 caracteres).")
    iniciar(async () => {
      const resultado = await registrarAjuste(productoId, lectura.cantidad, motivo)
      if (!resultado.ok) return setError(resultado.error)
      toast.success("Stock ajustado")
      setAbierto(false)
      setCantidad("")
      setMotivo("")
    })
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => !pendiente && setAbierto(v)}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <SlidersHorizontal className="size-4" aria-hidden />
          Ajustar stock
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-4 sm:max-w-md">
        <div>
          <DialogTitle className="text-xl">Ajustar stock</DialogTitle>
          <DialogDescription className="text-base">
            Ahora el sistema dice {formatearCantidad(stockActual, unidad)}. Escribe lo que hay de verdad.
          </DialogDescription>
        </div>
        <Campo
          id="cantidad-real"
          etiqueta={unidad === "libra" ? "Libras que hay" : "Unidades que hay"}
          ayuda={
            diferencia !== null && diferencia !== 0
              ? `Diferencia: ${diferencia > 0 ? "+" : ""}${formatearCantidad(diferencia, unidad)}`
              : undefined
          }
        >
          <Input id="cantidad-real" inputMode="decimal" autoComplete="off" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        </Campo>
        <Campo id="motivo-ajuste" etiqueta="Motivo">
          <Textarea
            id="motivo-ajuste"
            rows={2}
            maxLength={300}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Por ejemplo, se encontraron 2 cajas en el almacén"
          />
        </Campo>
        {error ? <AvisoError>{error}</AvisoError> : null}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)} disabled={pendiente}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={pendiente}>
            {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Guardar ajuste
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
