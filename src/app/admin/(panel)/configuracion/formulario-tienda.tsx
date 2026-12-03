"use client"

import { Loader2 } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { guardarConfiguracion } from "@/lib/operacion/acciones"
import type { Configuracion } from "@/lib/operacion/consultas"

const aNumero = (texto: string) => Number(texto.trim().replace(/\s/g, "").replace(",", "."))

/** RF-41 · Nombre de la tienda, billetes rápidos del cobro y umbrales de las alertas. */
export function FormularioTienda({ configuracion }: { configuracion: Configuracion }) {
  const [nombre, setNombre] = useState(configuracion.nombre_tienda)
  const [billetes, setBilletes] = useState(configuracion.billetes_rapidos.join(", "))
  const [limite, setLimite] = useState(String(configuracion.limite_salidas_semana).replace(".", ","))
  const [dias, setDias] = useState(String(configuracion.dias_sin_movimiento))
  const [error, setError] = useState<string | null>(null)
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [pendiente, iniciar] = useTransition()

  function guardar(evento: React.FormEvent) {
    evento.preventDefault()
    iniciar(async () => {
      setError(null)
      setCampos({})
      const lista = billetes
        .split(/[,;\s]+/)
        .filter(Boolean)
        .map((b) => aNumero(b))
      const resultado = await guardarConfiguracion({
        nombre_tienda: nombre,
        billetes_rapidos: lista,
        limite_salidas_semana: aNumero(limite),
        dias_sin_movimiento: aNumero(dias),
      })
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
      <Campo
        id="billetes"
        etiqueta="Billetes rápidos del cobro (CUP)"
        error={campos.billetes_rapidos}
        ayuda="Separados por comas. Son los botones para escribir lo recibido con un toque."
      >
        <Input id="billetes" inputMode="numeric" value={billetes} onChange={(e) => setBilletes(e.target.value)} />
      </Campo>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo
          id="limite-salidas"
          etiqueta="Límite semanal de salidas (CUP)"
          error={campos.limite_salidas_semana}
          ayuda="Al costo, por persona. Si alguien lo pasa, aparece una alerta en el inicio. 0 la desactiva."
        >
          <Input id="limite-salidas" inputMode="decimal" value={limite} onChange={(e) => setLimite(e.target.value)} />
        </Campo>
        <Campo
          id="dias-sin-movimiento"
          etiqueta="Días para «sin movimiento»"
          error={campos.dias_sin_movimiento}
          ayuda="Para las estadísticas: productos que no se venden desde hace tantos días."
        >
          <Input id="dias-sin-movimiento" inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value)} />
        </Campo>
      </div>
      {error ? <AvisoError>{error}</AvisoError> : null}
      <Button type="submit" className="self-end" disabled={pendiente}>
        {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        Guardar cambios
      </Button>
    </form>
  )
}
