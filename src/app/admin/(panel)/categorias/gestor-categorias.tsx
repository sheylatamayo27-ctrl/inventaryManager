"use client"

import { ArrowDown, ArrowUp, Check, Pencil, Plus, X } from "lucide-react"
import { useState, useTransition, type FormEvent } from "react"
import { toast } from "sonner"

import { AvisoError } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  cambiarEstadoCategoria,
  crearCategoria,
  moverCategoria,
  renombrarCategoria,
  type Resultado,
} from "@/lib/catalogo/acciones"
import type { Categoria } from "@/lib/catalogo/consultas"
import { cn } from "@/lib/utils"

type Props = { categorias: Categoria[]; productosPorCategoria: Record<string, number> }

export function GestorCategorias({ categorias, productosPorCategoria }: Props) {
  const [ocupado, iniciar] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [nueva, setNueva] = useState("")
  const [editando, setEditando] = useState<{ id: string; nombre: string } | null>(null)

  function ejecutar(accion: () => Promise<Resultado>, exito?: string, alTerminar?: () => void) {
    setError(null)
    iniciar(async () => {
      const resultado = await accion()
      if (!resultado.ok) {
        setError(resultado.error)
        return
      }
      if (exito) toast.success(exito)
      alTerminar?.()
    })
  }

  function alCrear(evento: FormEvent) {
    evento.preventDefault()
    const nombre = nueva.trim()
    ejecutar(() => crearCategoria(nombre), `Categoría «${nombre}» creada`, () => setNueva(""))
  }

  function alRenombrar(evento: FormEvent) {
    evento.preventDefault()
    if (!editando) return
    const { id, nombre } = editando
    ejecutar(() => renombrarCategoria(id, nombre), "Nombre guardado", () => setEditando(null))
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={alCrear} className="tarjeta flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
        <label htmlFor="nueva-categoria" className="sr-only">
          Nombre de la nueva categoría
        </label>
        <Input
          id="nueva-categoria"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          placeholder="Nueva categoría, por ejemplo Bebidas"
          maxLength={40}
          className="h-11 flex-1 bg-white text-base"
        />
        <Button type="submit" disabled={ocupado || nueva.trim().length < 2} className="h-11 gap-2 px-5">
          <Plus className="size-4" aria-hidden />
          Añadir categoría
        </Button>
      </form>

      {error ? <AvisoError>{error}</AvisoError> : null}

      {categorias.length === 0 ? (
        <p className="tarjeta px-6 py-10 text-center text-musgo">
          Aún no hay categorías. Crea la primera para poder dar de alta productos.
        </p>
      ) : (
        <ol className="tarjeta divide-y divide-linea overflow-hidden" aria-busy={ocupado}>
          {categorias.map((categoria, indice) => {
            const cantidad = productosPorCategoria[categoria.id] ?? 0
            const enEdicion = editando?.id === categoria.id

            return (
              <li key={categoria.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <div className="flex flex-col">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Subir ${categoria.nombre}`}
                    disabled={ocupado || indice === 0}
                    onClick={() => ejecutar(() => moverCategoria(categoria.id, "arriba"))}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Bajar ${categoria.nombre}`}
                    disabled={ocupado || indice === categorias.length - 1}
                    onClick={() => ejecutar(() => moverCategoria(categoria.id, "abajo"))}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                </div>

                {enEdicion ? (
                  <form onSubmit={alRenombrar} className="flex min-w-0 flex-1 items-center gap-2">
                    <label htmlFor={`nombre-${categoria.id}`} className="sr-only">
                      Nuevo nombre
                    </label>
                    <Input
                      id={`nombre-${categoria.id}`}
                      autoFocus
                      value={editando.nombre}
                      onChange={(e) => setEditando({ id: categoria.id, nombre: e.target.value })}
                      maxLength={40}
                      className="h-10 bg-white text-base"
                    />
                    <Button type="submit" size="icon" aria-label="Guardar nombre" disabled={ocupado} className="size-10">
                      <Check className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Cancelar"
                      onClick={() => setEditando(null)}
                      className="size-10"
                    >
                      <X className="size-4" aria-hidden />
                    </Button>
                  </form>
                ) : (
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("font-medium", categoria.activa ? "text-tinta" : "text-musgo line-through")}>
                      {categoria.nombre}
                    </span>
                    <span className="text-sm text-musgo">
                      {cantidad === 0 ? "Sin productos" : `${cantidad} ${cantidad === 1 ? "producto" : "productos"}`}
                      {categoria.activa ? "" : " · oculta en la tablet"}
                    </span>
                  </div>
                )}

                {!enEdicion ? (
                  <div className="flex items-center gap-4">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5"
                      onClick={() => setEditando({ id: categoria.id, nombre: categoria.nombre })}
                    >
                      <Pencil className="size-3.5" aria-hidden />
                      Renombrar
                    </Button>
                    <label className="flex items-center gap-2 text-sm text-musgo">
                      <Switch
                        checked={categoria.activa}
                        disabled={ocupado}
                        onCheckedChange={(activa) =>
                          ejecutar(
                            () => cambiarEstadoCategoria(categoria.id, activa),
                            activa ? "Categoría activada" : "Categoría desactivada",
                          )
                        }
                        aria-label={`${categoria.activa ? "Desactivar" : "Activar"} ${categoria.nombre}`}
                      />
                      {categoria.activa ? "Activa" : "Inactiva"}
                    </label>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
