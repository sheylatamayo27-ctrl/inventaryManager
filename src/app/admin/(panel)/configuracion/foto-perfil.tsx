"use client"

import { Camera, Crop, ImagePlus, Loader2, Trash2, UserRound } from "lucide-react"
import { useEffect, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { AvisoError } from "@/components/panel/campo"
import { DialogoEncuadre, type FotoOriginal } from "@/components/panel/dialogo-encuadre"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { ENCUADRE_INICIAL, type Encuadre } from "@/lib/catalogo/encuadre"
import { cambiarMiFoto } from "@/lib/operacion/acciones"

/** Tarjeta de Configuración: el admin se pone o cambia su propia foto de perfil. */
export function FotoPerfil({ nombre, fotoPath }: { nombre: string; fotoPath: string | null }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <section className="tarjeta flex items-center gap-4 p-5">
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={fotoPath ? "Cambiar tu foto de perfil" : "Añadir una foto de perfil"}
        className="group relative size-16 shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-bosque focus-visible:ring-offset-2"
      >
        {fotoPath ? (
          <FotoProducto ruta={fotoPath} nombre={nombre} className="size-16 rounded-full" />
        ) : (
          <span className="grid size-16 place-items-center rounded-full bg-muted text-musgo" aria-hidden>
            <UserRound className="size-7" />
          </span>
        )}
        <span className="absolute inset-0 grid place-items-center rounded-full bg-tinta/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          <Camera className="size-5" aria-hidden />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold text-tinta">Tu foto de perfil</h2>
      </div>
      <Button type="button" variant="outline" onClick={() => setAbierto(true)}>
        <ImagePlus className="size-4" aria-hidden />
        {fotoPath ? "Cambiar" : "Añadir"}
      </Button>
      {abierto ? <DialogoFotoPerfil nombre={nombre} fotoPath={fotoPath} onCerrar={() => setAbierto(false)} /> : null}
    </section>
  )
}

/** Se elige la imagen, se encuadra en cuadrado y se comprime antes de subirla. */
function DialogoFotoPerfil({ nombre, fotoPath, onCerrar }: { nombre: string; fotoPath: string | null; onCerrar: () => void }) {
  const [pendiente, iniciar] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [foto, setFoto] = useState<Blob | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [quitar, setQuitar] = useState(false)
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
    setQuitar(false)
    setOriginal({ foto: encuadrando.foto, encuadre })
    setEncuadrando(null)
  }

  const hayFoto = vistaPrevia || (!quitar && fotoPath)
  const sinCambios = !foto && !(quitar && fotoPath)

  function guardar() {
    setError(null)
    iniciar(async () => {
      const datos = new FormData()
      if (foto) datos.set("foto", new File([foto], "foto.webp", { type: "image/webp" }))
      if (quitar) datos.set("quitar_foto", "1")
      const resultado = await cambiarMiFoto(datos)
      if (!resultado.ok) return setError(resultado.error)
      toast.success("Foto actualizada")
      onCerrar()
    })
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !pendiente && onCerrar()}>
      <DialogContent className="gap-4 sm:max-w-md">
        <div>
          <DialogTitle className="text-xl">Tu foto de perfil</DialogTitle>
          <DialogDescription className="text-base">Se recorta en cuadrado.</DialogDescription>
        </div>

        <div className="flex flex-col items-center gap-4">
          {vistaPrevia ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={vistaPrevia} alt="Vista previa de la foto" className="size-36 rounded-full border border-linea object-cover" />
          ) : !quitar && fotoPath ? (
            <FotoProducto ruta={fotoPath} nombre={nombre} className="size-36 rounded-full" />
          ) : (
            <span className="grid size-36 place-items-center rounded-full bg-muted text-musgo" aria-hidden>
              <UserRound className="size-12" />
            </span>
          )}
          <input ref={selectorFoto} type="file" accept="image/*" className="sr-only" onChange={(e) => alElegirFoto(e.target.files?.[0])} />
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
                  setQuitar(true)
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

        <DialogoEncuadre foto={encuadrando?.foto ?? null} encuadreInicial={encuadrando?.encuadre} onCancelar={cerrarEncuadre} onListo={alEncuadrar} />
      </DialogContent>
    </Dialog>
  )
}
