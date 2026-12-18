"use client"

import { Loader2 } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { guardarConfiguracion } from "@/lib/operacion/acciones"
import type { Configuracion } from "@/lib/operacion/consultas"

/** RF-41 · Nombre de la tienda. Las tablets lo reciben al sincronizar. */
export function FormularioTienda({ configuracion }: { configuracion: Configuracion }) {
  const [nombre, setNombre] = useState(configuracion.nombre_tienda)
  const [error, setError] = useState<string | null>(null)
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [pendiente, iniciar] = useTransition()

  function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    iniciar(async () => {
      setError(null)
      setCampos({})
      const resultado = await guardarConfiguracion({ nombre_tienda: nombre })
      if (!resultado.ok) {
        setError(resultado.error)
        if ("campos" in resultado) setCampos(resultado.campos)
        return
      }
      toast.success("Configuración guardada. Las tablets la reciben al sincronizar.")
    })
  }

  return (
    <form onSubmit={guardar} className="tarjeta flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="titulo-tienda" noValidate>
      <h2 id="titulo-tienda" className="text-lg font-semibold text-tinta">
        La tienda
      </h2>
      <Campo id="nombre-tienda" etiqueta="Nombre de la tienda" error={campos.nombre_tienda} ayuda="Aparece arriba en las tablets.">
        <Input id="nombre-tienda" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </Campo>
      {error ? <AvisoError>{error}</AvisoError> : null}
      <Button type="submit" className="self-end" disabled={pendiente}>
        {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        Guardar cambios
      </Button>
    </form>
  )
}
