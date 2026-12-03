"use client"

import { Eye, EyeOff, KeyRound, Loader2, Pencil, Plus, UserRound, Users } from "lucide-react"
import { useState, useTransition, type ReactNode } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { formatearCUP, formatearMomento } from "@/lib/formato"
import {
  cambiarContrasenaDependiente,
  cambiarEstadoDependiente,
  crearDependiente,
  renombrarDependiente,
} from "@/lib/operacion/acciones"
import type { Dependiente } from "@/lib/operacion/consultas"
import { cn } from "@/lib/utils"

type Dialogo =
  | { tipo: "nuevo" }
  | { tipo: "nombre"; dependiente: Dependiente }
  | { tipo: "contrasena"; dependiente: Dependiente }
  | { tipo: "desactivar"; dependiente: Dependiente }
  | { tipo: "creado"; usuario: string; contrasena: string; nombre: string }
  | null

/** RF-36 / RF-37 · Alta, nombre, contraseña y estado de los dependientes. */
export function GestorDependientes({ dependientes }: { dependientes: Dependiente[] }) {
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [pendiente, iniciar] = useTransition()

  function reactivar(dependiente: Dependiente) {
    iniciar(async () => {
      const resultado = await cambiarEstadoDependiente(dependiente.id, true)
      if (resultado.ok) toast.success(`${dependiente.nombre} puede volver a vender`)
      else toast.error(resultado.error)
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button size="lg" onClick={() => setDialogo({ tipo: "nuevo" })}>
          <Plus className="size-4" aria-hidden />
          Nuevo dependiente
        </Button>
      </div>

      {dependientes.length === 0 ? (
        <section className="tarjeta flex flex-col items-center gap-3 px-6 py-12 text-center">
          <Users className="size-10 text-savia" aria-hidden />
          <h2 className="text-lg font-semibold text-tinta">Todavía no hay dependientes</h2>
          <p className="max-w-[44ch] text-musgo">
            Crea a cada persona con un usuario corto (por ejemplo, maria) y una contraseña. Después entra una vez con internet en la tablet.
          </p>
        </section>
      ) : (
        <ul className="tarjeta divide-y divide-linea">
          {dependientes.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-4 sm:px-5">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-full", d.activo ? "bg-brote text-hoja" : "bg-muted text-musgo")} aria-hidden>
                <UserRound className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium text-tinta">
                  {d.nombre}
                  {d.activo ? null : <Badge variant="outline">Desactivado</Badge>}
                </p>
                <p className="text-sm text-musgo">
                  Usuario <strong className="font-medium text-tinta">{d.usuario}</strong> ·{" "}
                  {d.ultimo_acceso ? `último acceso ${formatearMomento(d.ultimo_acceso)}` : "aún no ha entrado en una tablet"}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatearCUP(d.importe_mes)}</p>
                <p className="text-sm text-musgo">
                  {d.ventas_mes} {d.ventas_mes === 1 ? "venta" : "ventas"} este mes
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => setDialogo({ tipo: "nombre", dependiente: d })}>
                  <Pencil className="size-4" aria-hidden />
                  Nombre
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDialogo({ tipo: "contrasena", dependiente: d })}>
                  <KeyRound className="size-4" aria-hidden />
                  Contraseña
                </Button>
                {d.activo ? (
                  <Button variant="outline" size="sm" onClick={() => setDialogo({ tipo: "desactivar", dependiente: d })}>
                    Desactivar
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled={pendiente} onClick={() => reactivar(d)}>
                    Activar
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialogo?.tipo === "nuevo" ? (
        <DialogoNuevo
          onCerrar={() => setDialogo(null)}
          onCreado={(datos) => setDialogo({ tipo: "creado", ...datos })}
        />
      ) : null}
      {dialogo?.tipo === "creado" ? (
        <DialogoBase titulo="Dependiente creado" onCerrar={() => setDialogo(null)}>
          <p className="text-base">
            Dale estos datos a {dialogo.nombre}. Tiene que entrar una vez con internet en la tablet; después puede entrar sin conexión.
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-papel p-4 text-lg">
            <dt className="text-musgo">Usuario</dt>
            <dd className="font-semibold">{dialogo.usuario}</dd>
            <dt className="text-musgo">Contraseña</dt>
            <dd className="font-semibold">{dialogo.contrasena}</dd>
          </dl>
          <DialogFooter>
            <Button onClick={() => setDialogo(null)}>Listo</Button>
          </DialogFooter>
        </DialogoBase>
      ) : null}
      {dialogo?.tipo === "nombre" ? <DialogoNombre dependiente={dialogo.dependiente} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo?.tipo === "contrasena" ? <DialogoContrasena dependiente={dialogo.dependiente} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo?.tipo === "desactivar" ? <DialogoDesactivar dependiente={dialogo.dependiente} onCerrar={() => setDialogo(null)} /> : null}
    </div>
  )
}

function DialogoBase({ titulo, descripcion, onCerrar, children }: { titulo: string; descripcion?: string; onCerrar: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="gap-4 sm:max-w-md">
        <div>
          <DialogTitle className="text-xl">{titulo}</DialogTitle>
          {descripcion ? <DialogDescription className="text-base">{descripcion}</DialogDescription> : <DialogDescription className="sr-only">{titulo}</DialogDescription>}
        </div>
        {children}
      </DialogContent>
    </Dialog>
  )
}

function CampoContrasena({ id, valor, onCambio, error }: { id: string; valor: string; onCambio: (v: string) => void; error?: string }) {
  const [visible, setVisible] = useState(true)
  return (
    <Campo id={id} etiqueta="Contraseña" error={error} ayuda="Al menos 6 caracteres. La verás una vez para dársela.">
      <div className="relative">
        <Input id={id} type={visible ? "text" : "password"} autoComplete="new-password" value={valor} onChange={(e) => onCambio(e.target.value)} className="pr-11" />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-musgo hover:text-tinta"
        >
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
    </Campo>
  )
}

function DialogoNuevo({
  onCerrar,
  onCreado,
}: {
  onCerrar: () => void
  onCreado: (datos: { usuario: string; contrasena: string; nombre: string }) => void
}) {
  const [nombre, setNombre] = useState("")
  const [usuario, setUsuario] = useState("")
  const [contrasena, setContrasena] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [campos, setCampos] = useState<Record<string, string>>({})
  const [pendiente, iniciar] = useTransition()

  return (
    <DialogoBase titulo="Nuevo dependiente" descripcion="Entrará en la tablet con su usuario y su contraseña." onCerrar={() => !pendiente && onCerrar()}>
      <Campo id="nombre-dep" etiqueta="Nombre completo" error={campos.nombre}>
        <Input id="nombre-dep" autoComplete="off" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </Campo>
      <Campo id="usuario-dep" etiqueta="Usuario" error={campos.usuario} ayuda="Corto y sin tildes: maria, pedro.g, luis2…">
        <Input
          id="usuario-dep"
          autoComplete="off"
          autoCapitalize="none"
          maxLength={30}
          value={usuario}
          onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/\s/g, ""))}
        />
      </Campo>
      <CampoContrasena id="contrasena-dep" valor={contrasena} onCambio={setContrasena} error={campos.contrasena} />
      {error ? <AvisoError>{error}</AvisoError> : null}
      <DialogFooter>
        <Button variant="ghost" onClick={onCerrar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              setError(null)
              setCampos({})
              const resultado = await crearDependiente({ nombre, usuario, contrasena })
              if (!resultado.ok) {
                setError(resultado.error)
                if ("campos" in resultado) setCampos(resultado.campos)
                return
              }
              toast.success(`${nombre.trim()} ya puede vender`)
              onCreado({ usuario: usuario.trim(), contrasena, nombre: nombre.trim() })
            })
          }
        >
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Crear dependiente
        </Button>
      </DialogFooter>
    </DialogoBase>
  )
}

function DialogoNombre({ dependiente, onCerrar }: { dependiente: Dependiente; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(dependiente.nombre)
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()
  return (
    <DialogoBase titulo="Cambiar nombre" descripcion={`Usuario ${dependiente.usuario}. El usuario no cambia.`} onCerrar={() => !pendiente && onCerrar()}>
      <Campo id="nuevo-nombre" etiqueta="Nombre completo">
        <Input id="nuevo-nombre" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </Campo>
      {error ? <AvisoError>{error}</AvisoError> : null}
      <DialogFooter>
        <Button variant="ghost" onClick={onCerrar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              const resultado = await renombrarDependiente(dependiente.id, nombre)
              if (!resultado.ok) return setError(resultado.error)
              toast.success("Nombre guardado")
              onCerrar()
            })
          }
        >
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Guardar
        </Button>
      </DialogFooter>
    </DialogoBase>
  )
}

function DialogoContrasena({ dependiente, onCerrar }: { dependiente: Dependiente; onCerrar: () => void }) {
  const [contrasena, setContrasena] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()
  return (
    <DialogoBase
      titulo={`Nueva contraseña para ${dependiente.nombre}`}
      descripcion="En las tablets tendrá que entrar una vez con internet usando la nueva."
      onCerrar={() => !pendiente && onCerrar()}
    >
      <CampoContrasena id="nueva-contrasena" valor={contrasena} onCambio={setContrasena} />
      {error ? <AvisoError>{error}</AvisoError> : null}
      <DialogFooter>
        <Button variant="ghost" onClick={onCerrar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              const resultado = await cambiarContrasenaDependiente(dependiente.id, contrasena)
              if (!resultado.ok) return setError(resultado.error)
              toast.success("Contraseña cambiada")
              onCerrar()
            })
          }
        >
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Cambiar contraseña
        </Button>
      </DialogFooter>
    </DialogoBase>
  )
}

function DialogoDesactivar({ dependiente, onCerrar }: { dependiente: Dependiente; onCerrar: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()
  return (
    <DialogoBase titulo={`¿Desactivar a ${dependiente.nombre}?`} onCerrar={() => !pendiente && onCerrar()}>
      <p className="text-base text-musgo">
        No podrá entrar en ninguna tablet y su sesión se cierra en cuanto la tablet sincronice. Sus ventas siguen a su nombre y las
        que hizo sin conexión antes de este momento se aceptan. Se puede volver a activar.
      </p>
      {error ? <AvisoError>{error}</AvisoError> : null}
      <DialogFooter>
        <Button variant="ghost" onClick={onCerrar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          className="bg-error text-white hover:bg-error/90"
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              const resultado = await cambiarEstadoDependiente(dependiente.id, false)
              if (!resultado.ok) return setError(resultado.error)
              toast.success(`${dependiente.nombre} desactivado`)
              onCerrar()
            })
          }
        >
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Desactivar
        </Button>
      </DialogFooter>
    </DialogoBase>
  )
}
