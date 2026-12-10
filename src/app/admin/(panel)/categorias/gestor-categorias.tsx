"use client"

import { ArrowDown, ArrowUp, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react"
import { useState, useTransition, type FormEvent } from "react"
import { toast } from "sonner"

import { AvisoError } from "@/components/panel/campo"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  cambiarEstadoCategoria,
  crearCategoria,
  eliminarCategoria,
  moverCategoria,
  renombrarCategoria,
  type Resultado,
} from "@/lib/catalogo/acciones"
import type { Categoria } from "@/lib/catalogo/consultas"
import { cn } from "@/lib/utils"

type Props = { categorias: Categoria[]; productosPorCategoria: Record<string, number> }

/** Categoría que se quiere borrar y cuántos productos tiene (con productos, no se puede). */
type Borrado = { categoria: Categoria; cantidad: number }

export function GestorCategorias({ categorias, productosPorCategoria }: Props) {
  const [ocupado, iniciar] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [nueva, setNueva] = useState("")
  const [editando, setEditando] = useState<{ id: string; nombre: string } | null>(null)
  const [borrando, setBorrando] = useState<Borrado | null>(null)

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

  function pedirBorrado(categoria: Categoria, cantidad: number) {
    setError(null)
    setBorrando({ categoria, cantidad })
  }

  function alBorrar() {
    if (!borrando) return
    const { categoria } = borrando
    ejecutar(() => eliminarCategoria(categoria.id), `Categoría «${categoria.nombre}» eliminada`, () =>
      setBorrando(null),
    )
  }

  function cerrarBorrado() {
    if (ocupado) return
    setBorrando(null)
    setError(null)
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

      {/* Mientras el diálogo de borrar está abierto, el error se muestra dentro. */}
      {error && !borrando ? <AvisoError>{error}</AvisoError> : null}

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
                  // basis-40: en pantallas estrechas las acciones bajan a su propia línea.
                  <div className="flex min-w-0 flex-1 basis-40 flex-col">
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
                  <div className="ml-auto flex items-center gap-4">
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
                    {/* Con productos no se puede borrar: el icono queda atenuado y, al
                        pulsarlo, explica por qué (un title no se ve en pantallas táctiles). */}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Eliminar ${categoria.nombre}`}
                      aria-disabled={cantidad > 0 || undefined}
                      title={
                        cantidad > 0
                          ? `No se puede eliminar: tiene ${cantidad} ${cantidad === 1 ? "producto" : "productos"}`
                          : `Eliminar ${categoria.nombre}`
                      }
                      disabled={ocupado}
                      onClick={() => pedirBorrado(categoria, cantidad)}
                      className={cn(
                        "size-9",
                        cantidad > 0
                          ? "text-musgo/50 hover:bg-transparent hover:text-musgo/50"
                          : "text-destructive hover:bg-destructive/10 hover:text-destructive",
                      )}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ol>
      )}

      <Dialog open={borrando !== null} onOpenChange={(abierto) => !abierto && cerrarBorrado()}>
        <DialogContent className="gap-4 sm:max-w-md">
          {borrando && borrando.cantidad > 0 ? (
            <>
              <DialogTitle className="text-xl">No se puede eliminar «{borrando.categoria.nombre}»</DialogTitle>
              <DialogDescription className="text-base">
                Tiene {borrando.cantidad} {borrando.cantidad === 1 ? "producto" : "productos"}. Para eliminarla, primero
                cambia esos productos a otra categoría. Si solo quieres que no salga en la tablet, desactívala.
              </DialogDescription>
              <DialogFooter>
                <Button type="button" onClick={cerrarBorrado}>
                  Entendido
                </Button>
              </DialogFooter>
            </>
          ) : borrando ? (
            <>
              <DialogTitle className="text-xl">¿Eliminar la categoría «{borrando.categoria.nombre}»?</DialogTitle>
              <DialogDescription className="text-base">
                Desaparecerá del panel y de las tablets. Esto no se puede deshacer.
              </DialogDescription>
              {error ? <AvisoError>{error}</AvisoError> : null}
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={cerrarBorrado} disabled={ocupado}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={alBorrar}
                  disabled={ocupado}
                  className="gap-2 bg-destructive text-white hover:bg-destructive/90"
                >
                  {ocupado ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
                  Eliminar
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
