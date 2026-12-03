"use client"

import { Loader2, Plus } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { AvisoError } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { Categoria } from "@/lib/catalogo/consultas"
import { crearConteo } from "@/lib/operacion/acciones"
import { cn } from "@/lib/utils"

/** RF-31 · Conteo de toda la tienda o de una categoría. */
export function NuevoConteo({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [alcance, setAlcance] = useState<"todo" | "categoria">("todo")
  const [categoria, setCategoria] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()

  return (
    <Dialog open={abierto} onOpenChange={(v) => !pendiente && setAbierto(v)}>
      <DialogTrigger asChild>
        <Button size="lg">
          <Plus className="size-4" aria-hidden />
          Nuevo conteo
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-4 sm:max-w-md">
        <div>
          <DialogTitle className="text-xl">Nuevo conteo</DialogTitle>
          <DialogDescription className="text-base">
            Mientras cuentas se puede seguir vendiendo: las diferencias se calculan al confirmar.
          </DialogDescription>
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Qué vas a contar">
          {(
            [
              ["todo", "Toda la tienda"],
              ["categoria", "Una categoría"],
            ] as const
          ).map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={alcance === valor}
              onClick={() => setAlcance(valor)}
              className={cn(
                "h-12 rounded-xl border font-medium",
                alcance === valor ? "border-bosque bg-brote text-hoja ring-1 ring-bosque" : "border-linea bg-white hover:bg-papel",
              )}
            >
              {texto}
            </button>
          ))}
        </div>
        {alcance === "categoria" ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-[0.92rem] font-medium">Categoría</span>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="h-10 rounded-lg border border-input bg-white px-3 text-base"
            >
              <option value="">Elige una categoría</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {error ? <AvisoError>{error}</AvisoError> : null}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)} disabled={pendiente}>
            Cancelar
          </Button>
          <Button
            disabled={pendiente}
            onClick={() =>
              iniciar(async () => {
                setError(null)
                const resultado = await crearConteo(alcance, categoria || undefined)
                if (!resultado.ok) return setError(resultado.error)
                router.push(`/admin/conteos/${resultado.id}`)
              })
            }
          >
            {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Empezar a contar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
