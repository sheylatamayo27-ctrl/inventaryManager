"use client"

import { Loader2, TabletSmartphone } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError } from "@/components/panel/campo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { formatearMomento } from "@/lib/formato"
import { darDeBajaEquipo } from "@/lib/operacion/acciones"
import type { EquipoResumen } from "@/lib/operacion/consultas"

/** RF-42 · Tablets registradas, su última sincronización y la baja de una perdida. */
export function ListaTablets({ equipos }: { equipos: EquipoResumen[] }) {
  const [baja, setBaja] = useState<EquipoResumen | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()

  return (
    <section className="tarjeta flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="titulo-tablets">
      <div>
        <h2 id="titulo-tablets" className="text-lg font-semibold text-tinta">
          Tablets
        </h2>
        <p className="text-musgo">
          Para registrar una nueva, abre la dirección de la app seguida de <strong className="font-medium text-tinta">/pos</strong> en
          la tablet y entra con tu correo.
        </p>
      </div>
      {equipos.length === 0 ? (
        <p className="rounded-xl bg-papel px-4 py-6 text-center text-musgo">Todavía no hay tablets registradas.</p>
      ) : (
        <ul className="divide-y divide-linea rounded-xl border border-linea">
          {equipos.map((e) => {
            const atrasada = e.atrasada
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <TabletSmartphone className="size-5 shrink-0 text-savia" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-tinta">
                    {e.codigo} · {e.nombre}
                    {e.activo ? null : <Badge variant="outline">Dada de baja</Badge>}
                  </p>
                  <p className={atrasada ? "text-sm font-medium text-aviso" : "text-sm text-musgo"}>
                    {e.ultima_sincronizacion ? `Sincronizó el ${formatearMomento(e.ultima_sincronizacion)}` : "Aún no ha sincronizado"}
                    {atrasada ? " · más de 24 horas sin sincronizar" : ""}
                  </p>
                </div>
                {e.activo ? (
                  <Button variant="outline" size="sm" onClick={() => setBaja(e)}>
                    Dar de baja
                  </Button>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={baja !== null} onOpenChange={(v) => !v && !pendiente && setBaja(null)}>
        <DialogContent className="gap-4 sm:max-w-md">
          <DialogTitle className="text-xl">¿Dar de baja {baja?.nombre}?</DialogTitle>
          <DialogDescription className="text-base">
            Deja de vender y de sincronizar al instante. Si tenía ventas sin subir, se pierden: úsalo si la tablet se perdió o la
            robaron. Para volver a usarla habrá que registrarla de nuevo.
          </DialogDescription>
          {error ? <AvisoError>{error}</AvisoError> : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBaja(null)} disabled={pendiente}>
              Cancelar
            </Button>
            <Button
              className="bg-error text-white hover:bg-error/90"
              disabled={pendiente}
              onClick={() =>
                baja &&
                iniciar(async () => {
                  setError(null)
                  const resultado = await darDeBajaEquipo(baja.id)
                  if (!resultado.ok) return setError(resultado.error)
                  toast.success(`${baja.nombre} dada de baja`)
                  setBaja(null)
                })
              }
            >
              {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Dar de baja
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
