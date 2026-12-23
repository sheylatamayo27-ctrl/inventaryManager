"use client"

import {
  Camera,
  Crop,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  UserRound,
  UserRoundCheck,
  UserRoundX,
  Users,
  type LucideIcon,
} from "lucide-react"
import { useEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { DialogoEncuadre, type FotoOriginal } from "@/components/panel/dialogo-encuadre"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ENCUADRE_INICIAL, type Encuadre } from "@/lib/catalogo/encuadre"
import { formatearCUP, formatearMomento } from "@/lib/formato"
import {
  cambiarContrasenaDependiente,
  cambiarEstadoDependiente,
  cambiarFotoDependiente,
  crearDependiente,
  eliminarDependiente,
  renombrarDependiente,
} from "@/lib/operacion/acciones"
import type { Dependiente } from "@/lib/operacion/consultas"
import { cn } from "@/lib/utils"

type Dialogo =
  | { tipo: "nuevo" }
  | { tipo: "nombre"; dependiente: Dependiente }
  | { tipo: "contrasena"; dependiente: Dependiente }
  | { tipo: "foto"; dependiente: Dependiente }
  | { tipo: "desactivar"; dependiente: Dependiente }
  | { tipo: "eliminar"; dependiente: Dependiente }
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
            <li key={d.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-4 sm:items-center sm:gap-x-5 sm:gap-y-3 sm:px-5">
              {/* El propio círculo es el botón: al pulsarlo se cambia o se ve la foto. */}
              <button
                type="button"
                onClick={() => setDialogo({ tipo: "foto", dependiente: d })}
                aria-label={d.foto_path ? `Ver o cambiar la foto de ${d.nombre}` : `Añadir una foto a ${d.nombre}`}
                title={d.foto_path ? `Ver o cambiar la foto de ${d.nombre}` : `Añadir una foto a ${d.nombre}`}
                className="group/foto relative size-11 shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-bosque focus-visible:ring-offset-2"
              >
                {d.foto_path ? (
                  <FotoProducto
                    ruta={d.foto_path}
                    nombre={d.nombre}
                    className={cn("size-11 rounded-full", d.activo ? "" : "opacity-60 grayscale")}
                  />
                ) : (
                  <span className={cn("grid size-11 place-items-center rounded-full", d.activo ? "bg-brote text-hoja" : "bg-muted text-musgo")} aria-hidden>
                    <UserRound className="size-5" />
                  </span>
                )}
                <span
                  aria-hidden
                  className="absolute inset-0 grid place-items-center rounded-full bg-tinta/55 text-white opacity-0 transition-opacity group-hover/foto:opacity-100 group-focus-visible/foto:opacity-100"
                >
                  <Camera className="size-4" />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium text-tinta">
                  {d.nombre}
                  {d.activo ? null : <Badge variant="outline">Desactivado</Badge>}
                </p>
                <p className="text-sm text-musgo">
                  Usuario <strong className="font-medium text-tinta">{d.usuario}</strong> ·{" "}
                  {d.ultimo_acceso ? `último acceso ${formatearMomento(d.ultimo_acceso)}` : "aún no ha entrado en una tablet"}
                </p>
                {/* Cifras del mes: en móvil, discretas aquí debajo; en escritorio, a la derecha. */}
                <p className="mt-1 text-sm text-musgo sm:hidden">
                  <span className="font-semibold tabular-nums text-tinta">{formatearCUP(d.importe_mes)}</span> ·{" "}
                  {d.ventas_mes} {d.ventas_mes === 1 ? "venta" : "ventas"} este mes
                </p>
              </div>
              <div className="hidden text-right sm:block">
                <p className="font-semibold tabular-nums">{formatearCUP(d.importe_mes)}</p>
                <p className="text-sm text-musgo">
                  {d.ventas_mes} {d.ventas_mes === 1 ? "venta" : "ventas"} este mes
                </p>
              </div>
              {/* Acciones en escritorio: la fila de siempre. */}
              <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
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
                {/* Eliminar por completo: se pide confirmación, como en Categorías. */}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Eliminar a ${d.nombre}`}
                  title={`Eliminar a ${d.nombre}`}
                  onClick={() => setDialogo({ tipo: "eliminar", dependiente: d })}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
              {/* Acciones en móvil/tablet: un solo botón «⋯» con menú. La tarjeta queda limpia
                  y el borrado queda protegido dentro del menú, no suelto. */}
              <MenuAcciones
                dependiente={d}
                pendiente={pendiente}
                onElegir={(tipo) => setDialogo({ tipo, dependiente: d })}
                onReactivar={() => reactivar(d)}
                className="sm:hidden"
              />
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
      {dialogo?.tipo === "foto" ? <DialogoFoto dependiente={dialogo.dependiente} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo?.tipo === "desactivar" ? <DialogoDesactivar dependiente={dialogo.dependiente} onCerrar={() => setDialogo(null)} /> : null}
      {dialogo?.tipo === "eliminar" ? <DialogoEliminar dependiente={dialogo.dependiente} onCerrar={() => setDialogo(null)} /> : null}
    </div>
  )
}

/**
 * Acciones de cada dependiente en móvil/tablet: un solo botón «⋯» que abre un menú.
 * Así la tarjeta queda limpia y el borrado no queda como un icono suelto. En escritorio
 * no se usa: allí se ve la fila de botones de siempre.
 */
function MenuAcciones({
  dependiente,
  pendiente,
  onElegir,
  onReactivar,
  className,
}: {
  dependiente: Dependiente
  pendiente: boolean
  onElegir: (tipo: "nombre" | "contrasena" | "desactivar" | "eliminar") => void
  onReactivar: () => void
  className?: string
}) {
  const [abierto, setAbierto] = useState(false)
  // Cierra el menú antes de lanzar la acción, para que no quede abierto bajo el diálogo.
  const cerrarY = (accion: () => void) => () => {
    setAbierto(false)
    accion()
  }

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`Acciones de ${dependiente.nombre}`}
          className={cn("shrink-0 text-musgo", className)}
        >
          <MoreVertical className="size-5" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 gap-0.5 p-1.5">
        <ItemMenu icono={Pencil} onClick={cerrarY(() => onElegir("nombre"))}>
          Cambiar nombre
        </ItemMenu>
        <ItemMenu icono={KeyRound} onClick={cerrarY(() => onElegir("contrasena"))}>
          Cambiar contraseña
        </ItemMenu>
        {dependiente.activo ? (
          <ItemMenu icono={UserRoundX} onClick={cerrarY(() => onElegir("desactivar"))}>
            Desactivar
          </ItemMenu>
        ) : (
          <ItemMenu icono={UserRoundCheck} disabled={pendiente} onClick={cerrarY(onReactivar)}>
            Activar
          </ItemMenu>
        )}
        <div className="my-1 h-px bg-linea" aria-hidden />
        <ItemMenu icono={Trash2} destructivo onClick={cerrarY(() => onElegir("eliminar"))}>
          Eliminar
        </ItemMenu>
      </PopoverContent>
    </Popover>
  )
}

function ItemMenu({
  icono: Icono,
  destructivo,
  children,
  ...props
}: ComponentProps<"button"> & { icono: LucideIcon; destructivo?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left text-[0.95rem] text-tinta outline-none transition-colors hover:bg-muted focus-visible:bg-muted disabled:pointer-events-none disabled:opacity-50",
        destructivo && "text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10",
      )}
      {...props}
    >
      <Icono className="size-4 shrink-0" aria-hidden />
      {children}
    </button>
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

/** Foto de perfil: se elige, se encuadra en cuadrado y se comprime antes de subirla. */
function DialogoFoto({ dependiente, onCerrar }: { dependiente: Dependiente; onCerrar: () => void }) {
  const [pendiente, iniciar] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [foto, setFoto] = useState<Blob | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [quitarFoto, setQuitarFoto] = useState(false)
  const selectorFoto = useRef<HTMLInputElement>(null)
  const [original, setOriginal] = useState<{ foto: FotoOriginal; encuadre: Encuadre } | null>(null)
  const [encuadrando, setEncuadrando] = useState<{ foto: FotoOriginal; encuadre: Encuadre } | null>(null)

  useEffect(() => () => void (vistaPrevia && URL.revokeObjectURL(vistaPrevia)), [vistaPrevia])
  const urlOriginal = original?.foto.url
  useEffect(() => () => void (urlOriginal && URL.revokeObjectURL(urlOriginal)), [urlOriginal])

  function alElegirFoto(archivo: File | undefined) {
    if (selectorFoto.current) selectorFoto.current.value = ""
    if (!archivo) return
    setError(null)
    if (!archivo.type.startsWith("image/")) {
      setError("Ese archivo no es una imagen. Elige una foto (JPG o PNG).")
      return
    }
    setEncuadrando({ foto: { archivo, url: URL.createObjectURL(archivo) }, encuadre: ENCUADRE_INICIAL })
  }

  function cerrarEncuadre() {
    if (encuadrando && encuadrando.foto !== original?.foto) URL.revokeObjectURL(encuadrando.foto.url)
    setEncuadrando(null)
  }

  function alEncuadrar(recorte: Blob, encuadre: Encuadre) {
    if (!encuadrando) return
    setFoto(recorte)
    setVistaPrevia(URL.createObjectURL(recorte))
    setQuitarFoto(false)
    setOriginal({ foto: encuadrando.foto, encuadre })
    setEncuadrando(null)
  }

  const hayFoto = vistaPrevia || (!quitarFoto && dependiente.foto_path)
  const sinCambios = !foto && !(quitarFoto && dependiente.foto_path)

  function guardar() {
    setError(null)
    iniciar(async () => {
      const datos = new FormData()
      if (foto) datos.set("foto", new File([foto], "foto.webp", { type: "image/webp" }))
      if (quitarFoto) datos.set("quitar_foto", "1")
      const resultado = await cambiarFotoDependiente(dependiente.id, datos)
      if (!resultado.ok) return setError(resultado.error)
      toast.success("Foto actualizada")
      onCerrar()
    })
  }

  return (
    <DialogoBase
      titulo={`Foto de ${dependiente.nombre}`}
      descripcion="Se encuadra en un cuadrado y se reduce sola para que cargue rápido."
      onCerrar={() => !pendiente && onCerrar()}
    >
      <div className="flex flex-col items-center gap-4">
        {vistaPrevia ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={vistaPrevia} alt="Vista previa de la foto" className="size-36 rounded-full border border-linea object-cover" />
        ) : !quitarFoto && dependiente.foto_path ? (
          <FotoProducto ruta={dependiente.foto_path} nombre={dependiente.nombre} className="size-36 rounded-full" />
        ) : (
          <span className="grid size-36 place-items-center rounded-full bg-muted text-musgo" aria-hidden>
            <UserRound className="size-12" />
          </span>
        )}
        <input
          ref={selectorFoto}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => alElegirFoto(e.target.files?.[0])}
        />
        <div className="flex w-full flex-col gap-2">
          <Button type="button" variant="outline" onClick={() => selectorFoto.current?.click()}>
            <ImagePlus className="size-4" aria-hidden />
            {hayFoto ? "Cambiar foto" : "Elegir foto"}
          </Button>
          {vistaPrevia && original ? (
            <Button type="button" variant="outline" onClick={() => setEncuadrando(original)}>
              <Crop className="size-4" aria-hidden />
              Ajustar encuadre
            </Button>
          ) : null}
          {hayFoto ? (
            <Button
              type="button"
              variant="ghost"
              className="text-musgo"
              onClick={() => {
                setFoto(null)
                setVistaPrevia(null)
                setOriginal(null)
                setQuitarFoto(true)
              }}
            >
              <Trash2 className="size-4" aria-hidden />
              Quitar foto
            </Button>
          ) : null}
        </div>
      </div>
      {error ? <AvisoError>{error}</AvisoError> : null}
      <DialogFooter>
        <Button variant="ghost" onClick={onCerrar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button onClick={guardar} disabled={pendiente || sinCambios}>
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Guardar
        </Button>
      </DialogFooter>
      <DialogoEncuadre
        foto={encuadrando?.foto ?? null}
        encuadreInicial={encuadrando?.encuadre}
        onCancelar={cerrarEncuadre}
        onListo={alEncuadrar}
      />
    </DialogoBase>
  )
}

/** RN-36 · Eliminar por completo. Si tiene ventas, la base lo impide y el aviso propone desactivarlo. */
function DialogoEliminar({ dependiente, onCerrar }: { dependiente: Dependiente; onCerrar: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [pendiente, iniciar] = useTransition()
  return (
    <DialogoBase titulo={`¿Eliminar a ${dependiente.nombre}?`} onCerrar={() => !pendiente && onCerrar()}>
      <p className="text-base text-musgo">
        Se borra por completo: su cuenta, su foto y su historial de accesos. No podrá entrar en ninguna tablet y no quedará
        rastro de él. Esto no se puede deshacer.
      </p>
      <p className="text-sm text-musgo">
        Si tiene ventas registradas no se puede eliminar, porque esos datos se conservan. En ese caso, desactívalo.
      </p>
      {error ? <AvisoError>{error}</AvisoError> : null}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCerrar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button
          type="button"
          className="gap-2 bg-destructive text-white hover:bg-destructive/90"
          disabled={pendiente}
          onClick={() =>
            iniciar(async () => {
              setError(null)
              const resultado = await eliminarDependiente(dependiente.id)
              if (!resultado.ok) return setError(resultado.error)
              toast.success(`${dependiente.nombre} eliminado`)
              onCerrar()
            })
          }
        >
          {pendiente ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
          Eliminar
        </Button>
      </DialogFooter>
    </DialogoBase>
  )
}
