"use client"

import { Plus } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { Categoria } from "@/lib/catalogo/consultas"
import { FormularioProducto } from "./formulario-producto"

/**
 * RF-21 · Alta de producto en un modal (sin salir de la lista). Al crearlo se
 * queda en Productos con el stock ya al día y el aviso enlaza a su detalle.
 */
export function DialogoNuevoProducto({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button size="lg">
          <Plus className="size-4" aria-hidden />
          Nuevo producto
        </Button>
      </DialogTrigger>
      <DialogContent className="flex h-dvh max-h-dvh max-w-none flex-col gap-0 rounded-none p-0 sm:h-auto sm:max-h-[min(90dvh,56rem)] sm:max-w-3xl sm:rounded-2xl">
        <div className="flex flex-col gap-1 border-b border-linea px-5 pt-5 pb-4 pr-12 sm:px-6">
          <DialogTitle className="text-xl">Nuevo producto</DialogTitle>
          <DialogDescription className="text-base">
            Nombre, categoría y precio. Si quieres, indica el stock que hay ahora y una foto.
          </DialogDescription>
        </div>
        <FormularioProducto
          modo="crear"
          enModal
          categorias={categorias}
          onCerrar={() => setAbierto(false)}
          onExito={(id, nombre) => {
            setAbierto(false)
            toast.success(`Producto «${nombre}» creado`, {
              description: "Ya aparece en la lista con su stock al día.",
              action: id ? { label: "Ver producto", onClick: () => router.push(`/admin/productos/${id}`) } : undefined,
            })
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
