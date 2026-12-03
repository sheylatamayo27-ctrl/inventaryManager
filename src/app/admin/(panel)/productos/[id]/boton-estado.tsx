"use client"

import { Loader2 } from "lucide-react"
import { useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cambiarEstadoProducto } from "@/lib/catalogo/acciones"

/** Activa o desactiva el producto. Desactivado no se borra: deja de verse en la tablet. */
export function BotonEstadoProducto({ id, activo }: { id: string; activo: boolean }) {
  const [pendiente, iniciar] = useTransition()

  return (
    <Button
      variant="outline"
      disabled={pendiente}
      onClick={() =>
        iniciar(async () => {
          const resultado = await cambiarEstadoProducto(id, !activo)
          if (resultado.ok) toast.success(activo ? "Producto desactivado: ya no aparece en la tablet" : "Producto activado")
          else toast.error(resultado.error)
        })
      }
    >
      {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {activo ? "Desactivar" : "Activar"}
    </Button>
  )
}
