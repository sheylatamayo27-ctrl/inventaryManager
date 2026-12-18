"use client"

import { Crop, ImagePlus, Loader2, Plus, Trash2, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { Controller, useForm, useWatch, type FieldErrors, type FieldPath, type Resolver } from "react-hook-form"
import { toast } from "sonner"

import { AvisoError, Campo } from "@/components/panel/campo"
import { DialogoEncuadre, type FotoOriginal } from "@/components/panel/dialogo-encuadre"
import { FotoProducto } from "@/components/panel/foto-producto"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { actualizarProducto, crearCategoria, crearProducto, type Resultado } from "@/lib/catalogo/acciones"
import type { Categoria, Producto } from "@/lib/catalogo/consultas"
import { ENCUADRE_INICIAL, type Encuadre } from "@/lib/catalogo/encuadre"
import { esquemaProducto, esquemaProductoNuevo, type UnidadVenta } from "@/lib/catalogo/esquemas"
import { formatearCUP } from "@/lib/formato"
import { cn } from "@/lib/utils"

type Props =
  | {
      modo: "crear"
      categorias: Categoria[]
      /** Cuando se muestra dentro de un modal usa un diseño de una columna con pie fijo. */
      enModal?: boolean
      onCerrar?: () => void
      onExito?: (id: string, nombre: string) => void
    }
  | { modo: "editar"; categorias: Categoria[]; producto: Producto; tieneMovimientos: boolean }

type Valores = {
  nombre: string
  categoria_id: string
  unidad_venta: UnidadVenta
  precio_venta: string
  stock_minimo: string
  descripcion: string
  stock_inicial: string
  costo_inicial: string
}

const aTexto = (valor: number | null | undefined) => (valor === null || valor === undefined ? "" : String(valor).replace(".", ","))
const aNumero = (texto: string) => {
  const limpio = texto.trim().replace(",", ".")
  return limpio === "" ? null : Number(limpio)
}

/** Los campos vacíos cuentan como «sin valor» para el esquema. */
function vacioComoAusente<T extends Record<string, unknown>>(valores: T) {
  return Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, v === "" ? undefined : v]))
}

/**
 * Valida con el mismo esquema que usa el servidor. El formulario guarda textos
 * («12,5») y el esquema los convierte en números al validar.
 */
function resolverCon(esquema: typeof esquemaProducto | typeof esquemaProductoNuevo): Resolver<Valores> {
  return (valores) => {
    const resultado = esquema.safeParse(vacioComoAusente(valores))
    if (resultado.success) return { values: valores, errors: {} }

    const errores: FieldErrors<Valores> = {}
    for (const problema of resultado.error.issues) {
      const campo = problema.path.join(".") as keyof Valores
      if (campo && !errores[campo]) errores[campo] = { type: "validacion", message: problema.message }
    }
    return { values: {}, errors: errores }
  }
}

export function FormularioProducto(props: Props) {
  const router = useRouter()
  const esNuevo = props.modo === "crear"
  const enModal = props.modo === "crear" && !!props.enModal
  const producto = props.modo === "editar" ? props.producto : null
  const [guardando, iniciar] = useTransition()
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)

  // Las categorías se mantienen en estado para poder añadir una nueva sin salir del formulario.
  const [categorias, setCategorias] = useState<Categoria[]>(props.categorias)

  const formulario = useForm<Valores>({
    resolver: resolverCon(esNuevo ? esquemaProductoNuevo : esquemaProducto),
    defaultValues: {
      nombre: producto?.nombre ?? "",
      categoria_id: producto?.categoria_id ?? (props.categorias.length === 1 ? props.categorias[0].id : ""),
      unidad_venta: producto?.unidad_venta ?? "unidad",
      precio_venta: aTexto(producto?.precio_venta),
      stock_minimo: aTexto(producto?.stock_minimo ?? 0),
      descripcion: producto?.descripcion ?? "",
      stock_inicial: "",
      costo_inicial: "",
    },
  })

  const { register, control, handleSubmit, setError, setValue, formState } = formulario
  const errores = formState.errors
  const [unidad, precio, costoInicial] = useWatch({ control, name: ["unidad_venta", "precio_venta", "costo_inicial"] })

  // Foto: se encuadra y se comprime en el navegador antes de enviarla.
  const [foto, setFoto] = useState<Blob | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [quitarFoto, setQuitarFoto] = useState(false)
  const selectorFoto = useRef<HTMLInputElement>(null)
  // La foto original y su encuadre se guardan para poder reajustarlo.
  const [original, setOriginal] = useState<{ foto: FotoOriginal; encuadre: Encuadre } | null>(null)
  const [encuadrando, setEncuadrando] = useState<{ foto: FotoOriginal; encuadre: Encuadre } | null>(null)

  // Crear categoría en línea (desde el selector).
  const [categoriaAbierta, setCategoriaAbierta] = useState(false)
  const [creandoCategoria, setCreandoCategoria] = useState(false)
  const [nombreCategoria, setNombreCategoria] = useState("")
  const [errorCategoria, setErrorCategoria] = useState<string | null>(null)
  const [guardandoCategoria, iniciarCategoria] = useTransition()

  useEffect(() => () => void (vistaPrevia && URL.revokeObjectURL(vistaPrevia)), [vistaPrevia])
  const urlOriginal = original?.foto.url
  useEffect(() => () => void (urlOriginal && URL.revokeObjectURL(urlOriginal)), [urlOriginal])

  function alElegirFoto(archivo: File | undefined) {
    if (selectorFoto.current) selectorFoto.current.value = ""
    if (!archivo) return
    setErrorGeneral(null)
    if (!archivo.type.startsWith("image/")) {
      setErrorGeneral("Ese archivo no es una imagen. Elige una foto (JPG o PNG).")
      return
    }
    setEncuadrando({ foto: { archivo, url: URL.createObjectURL(archivo) }, encuadre: ENCUADRE_INICIAL })
  }

  /** Libera la foto que se estaba encuadrando si no es la que ya estaba elegida. */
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

  function abrirNuevaCategoria() {
    setCategoriaAbierta(false)
    setErrorCategoria(null)
    setNombreCategoria("")
    // Se espera a que el selector cierre su capa antes de abrir el diálogo.
    requestAnimationFrame(() => setCreandoCategoria(true))
  }

  function guardarCategoria(evento: FormEvent) {
    evento.preventDefault()
    const nombre = nombreCategoria.trim()
    setErrorCategoria(null)
    iniciarCategoria(async () => {
      const resultado = await crearCategoria(nombre)
      if (!resultado.ok || !resultado.id) {
        setErrorCategoria(resultado.ok ? "No se pudo crear la categoría." : resultado.error)
        return
      }
      const nueva: Categoria = { id: resultado.id, nombre, orden: categorias.length + 1, activa: true }
      setCategorias((actuales) => [...actuales, nueva])
      setValue("categoria_id", resultado.id, { shouldValidate: true, shouldDirty: true })
      setCreandoCategoria(false)
      setNombreCategoria("")
      toast.success(`Categoría «${nombre}» creada`)
    })
  }

  function enviar(valores: Valores) {
    setErrorGeneral(null)
    const datos = new FormData()
    datos.set("datos", JSON.stringify(vacioComoAusente(valores)))
    if (foto) datos.set("foto", new File([foto], "foto.webp", { type: "image/webp" }))
    if (quitarFoto) datos.set("quitar_foto", "1")

    iniciar(async () => {
      const resultado: Resultado = producto ? await actualizarProducto(producto.id, datos) : await crearProducto(datos)
      if (!resultado.ok) {
        setErrorGeneral(resultado.error)
        for (const [campo, mensaje] of Object.entries(resultado.campos ?? {})) {
          setError(campo as FieldPath<Valores>, { message: mensaje })
        }
        return
      }
      if (props.modo === "crear" && props.onExito) {
        props.onExito(resultado.id ?? "", valores.nombre.trim())
        return
      }
      toast.success(producto ? "Cambios guardados" : `Producto «${valores.nombre.trim()}» creado`)
      router.push(`/admin/productos/${resultado.id}`)
    })
  }

  const precioNumero = aNumero(precio)
  const costoReferencia = producto ? producto.costo_promedio : aNumero(costoInicial)
  const vendeABajoCosto = precioNumero !== null && costoReferencia !== null && costoReferencia > 0 && precioNumero < costoReferencia
  const sufijo = unidad === "libra" ? "por libra" : "por unidad"
  const fotoActual = quitarFoto ? null : producto?.foto_path ?? null

  const claseSeccion = enModal
    ? "flex flex-col gap-5 rounded-xl border border-linea p-4 sm:p-5"
    : "tarjeta flex flex-col gap-5 p-5 sm:p-6"

  // Secciones del formulario. Se componen una vez y se colocan en el diseño de página o de modal.
  const seccionDatos = (
    <section className={claseSeccion} aria-labelledby="titulo-datos">
      <h2 id="titulo-datos" className="text-lg font-semibold text-tinta">
        Datos del producto
      </h2>

      <Campo id="nombre" etiqueta="Nombre" error={errores.nombre?.message}>
        <Input id="nombre" autoComplete="off" maxLength={80} aria-invalid={!!errores.nombre} {...register("nombre")} />
      </Campo>

      <Campo id="categoria" etiqueta="Categoría" error={errores.categoria_id?.message}>
        <Controller
          control={control}
          name="categoria_id"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={field.onChange}
              open={categoriaAbierta}
              onOpenChange={setCategoriaAbierta}
            >
              <SelectTrigger id="categoria" className="w-full" aria-invalid={!!errores.categoria_id}>
                <SelectValue placeholder="Elige una categoría" />
              </SelectTrigger>
              <SelectContent>
                {categorias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                    {c.activa ? "" : " (inactiva)"}
                  </SelectItem>
                ))}
                {categorias.length > 0 ? <SelectSeparator /> : null}
                <button
                  type="button"
                  onClick={abrirNuevaCategoria}
                  className="relative flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-bosque outline-hidden transition-colors hover:bg-brote focus-visible:bg-brote"
                >
                  <Plus className="size-4" aria-hidden />
                  Agregar categoría
                </button>
              </SelectContent>
            </Select>
          )}
        />
      </Campo>

      <fieldset className="flex flex-col gap-1.5" disabled={props.modo === "editar" && props.tieneMovimientos}>
        <legend className="mb-1.5 text-[0.92rem] font-medium">Se vende por</legend>
        <Controller
          control={control}
          name="unidad_venta"
          render={({ field }) => (
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {(
                [
                  ["unidad", "Unidad", "Latas, paquetes, piezas"],
                  ["libra", "Libra", "Se pesa en la balanza"],
                ] as const
              ).map(([valor, titulo, detalle]) => (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={field.value === valor}
                  onClick={() => field.onChange(valor)}
                  className={cn(
                    "flex flex-col items-start rounded-xl border px-4 py-3 text-left transition-colors disabled:opacity-60",
                    field.value === valor ? "border-bosque bg-brote ring-1 ring-bosque" : "border-linea bg-white hover:bg-papel",
                  )}
                >
                  <span className="font-semibold text-tinta">{titulo}</span>
                  <span className="text-sm text-musgo">{detalle}</span>
                </button>
              ))}
            </div>
          )}
        />
        {props.modo === "editar" && props.tieneMovimientos ? (
          <p className="text-sm text-musgo">No se puede cambiar: el producto ya tiene entradas o ventas.</p>
        ) : null}
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Campo id="precio" etiqueta={`Precio de venta (CUP ${sufijo})`} error={errores.precio_venta?.message}>
          <Input id="precio" inputMode="decimal" autoComplete="off" aria-invalid={!!errores.precio_venta} {...register("precio_venta")} />
        </Campo>
        <Campo
          id="stock-minimo"
          etiqueta="Stock mínimo"
          error={errores.stock_minimo?.message}
          ayuda="Avisa cuando queda esto o menos."
        >
          <Input id="stock-minimo" inputMode="decimal" autoComplete="off" aria-invalid={!!errores.stock_minimo} {...register("stock_minimo")} />
        </Campo>
      </div>

      {vendeABajoCosto ? (
        <p className="flex items-start gap-2 rounded-lg bg-aviso-fondo px-3 py-2.5 text-sm text-aviso">
          <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden />
          El precio está por debajo del costo ({formatearCUP(costoReferencia as number)}). Se puede guardar, pero se
          venderá con pérdida.
        </p>
      ) : null}

      <Campo id="descripcion" etiqueta="Descripción corta" opcional error={errores.descripcion?.message}>
        <Textarea id="descripcion" rows={2} maxLength={200} {...register("descripcion")} />
      </Campo>
    </section>
  )

  const seccionStock = esNuevo ? (
    <section className={claseSeccion} aria-labelledby="titulo-stock">
      <div>
        <h2 id="titulo-stock" className="text-lg font-semibold text-tinta">
          Stock inicial
        </h2>
        <p className="text-musgo">Lo que hay ahora en la tienda. Si no tienes, déjalo vacío y regístralo después como abastecimiento.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo
          id="stock-inicial"
          etiqueta={unidad === "libra" ? "Libras que hay" : "Unidades que hay"}
          opcional
          error={errores.stock_inicial?.message}
        >
          <Input id="stock-inicial" inputMode="decimal" autoComplete="off" {...register("stock_inicial")} />
        </Campo>
        <Campo id="costo-inicial" etiqueta={`Costo de compra (CUP ${sufijo})`} opcional error={errores.costo_inicial?.message}>
          <Input id="costo-inicial" inputMode="decimal" autoComplete="off" {...register("costo_inicial")} />
        </Campo>
      </div>
    </section>
  ) : null

  const seccionFoto = (
    <section
      className={cn(
        "flex flex-col items-center gap-4",
        enModal ? "rounded-xl border border-linea p-4 sm:p-5" : "tarjeta p-5",
      )}
      aria-labelledby="titulo-foto"
    >
      <h2 id="titulo-foto" className="self-start text-lg font-semibold text-tinta">
        Foto
      </h2>
      {vistaPrevia ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={vistaPrevia} alt="Vista previa de la foto" className="size-40 rounded-2xl border border-linea object-cover" />
      ) : (
        <FotoProducto ruta={fotoActual} nombre={formulario.getValues("nombre") || "?"} tamano="lg" className="size-40" />
      )}
      <input
        ref={selectorFoto}
        type="file"
        accept="image/*"
        className="sr-only"
        id="selector-foto"
        onChange={(e) => alElegirFoto(e.target.files?.[0])}
      />
      <div className="flex w-full flex-col gap-2">
        <Button type="button" variant="outline" onClick={() => selectorFoto.current?.click()}>
          <ImagePlus className="size-4" aria-hidden />
          {vistaPrevia || fotoActual ? "Cambiar foto" : "Elegir foto"}
        </Button>
        {vistaPrevia && original ? (
          <Button type="button" variant="outline" onClick={() => setEncuadrando(original)}>
            <Crop className="size-4" aria-hidden />
            Ajustar encuadre
          </Button>
        ) : null}
        {vistaPrevia || fotoActual ? (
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
      <p className="text-center text-sm text-musgo">
        Al elegirla, la encuadras dentro del cuadro: puedes moverla, acercarla o verla entera. Se reduce sola para que cargue
        rápido.
      </p>
      <DialogoEncuadre
        foto={encuadrando?.foto ?? null}
        encuadreInicial={encuadrando?.encuadre}
        onCancelar={cerrarEncuadre}
        onListo={alEncuadrar}
      />
    </section>
  )

  const dialogoCategoria = (
    <Dialog
      open={creandoCategoria}
      onOpenChange={(abierto) => {
        if (!abierto && !guardandoCategoria) setCreandoCategoria(false)
      }}
    >
      <DialogContent className="gap-4 sm:max-w-lg">
        <DialogTitle className="text-xl">Nueva categoría</DialogTitle>
        <DialogDescription className="text-base">
          Es la pestaña donde el producto aparece en la tablet. Queda seleccionada al crearla.
        </DialogDescription>
        <form onSubmit={guardarCategoria} className="flex flex-col gap-4">
          <Campo id="nombre-categoria" etiqueta="Nombre" error={errorCategoria ?? undefined}>
            <Input
              id="nombre-categoria"
              autoFocus
              autoComplete="off"
              maxLength={40}
              value={nombreCategoria}
              onChange={(e) => setNombreCategoria(e.target.value)}
              placeholder="Por ejemplo, Bebidas"
              aria-invalid={!!errorCategoria}
            />
          </Campo>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setCreandoCategoria(false)} disabled={guardandoCategoria}>
              Cancelar
            </Button>
            <Button type="submit" disabled={guardandoCategoria || nombreCategoria.trim().length < 2}>
              {guardandoCategoria ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
              Agregar categoría
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )

  // Diseño de modal: una columna, cuerpo con desplazamiento y pie fijo con las acciones.
  if (enModal) {
    return (
      <>
        <form onSubmit={handleSubmit(enviar)} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-6">
            {seccionDatos}
            {seccionStock}
            {seccionFoto}
          </div>
          <footer className="flex flex-col gap-3 border-t border-linea bg-white px-5 py-4 sm:px-6">
            {errorGeneral ? <AvisoError>{errorGeneral}</AvisoError> : null}
            <div className="flex gap-2 sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                size="lg"
                onClick={() => props.modo === "crear" && props.onCerrar?.()}
                disabled={guardando}
              >
                Cancelar
              </Button>
              <Button type="submit" size="lg" disabled={guardando} className="flex-1 sm:flex-none sm:min-w-44">
                {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {guardando ? "Guardando…" : "Crear producto"}
              </Button>
            </div>
          </footer>
        </form>
        {dialogoCategoria}
      </>
    )
  }

  // Diseño de página: dos columnas con la foto y las acciones en una barra lateral.
  return (
    <>
      <form onSubmit={handleSubmit(enviar)} noValidate className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-5">
          {seccionDatos}
          {seccionStock}
        </div>

        <aside className="flex flex-col gap-5">
          {seccionFoto}

          <div className="flex flex-col gap-3 lg:sticky lg:top-6">
            {errorGeneral ? <AvisoError>{errorGeneral}</AvisoError> : null}
            <Button type="submit" size="lg" disabled={guardando} className="w-full">
              {guardando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {guardando ? "Guardando…" : esNuevo ? "Crear producto" : "Guardar cambios"}
            </Button>
            <Button asChild variant="ghost" size="lg" className="w-full">
              <Link href={producto ? `/admin/productos/${producto.id}` : "/admin/productos"}>Cancelar</Link>
            </Button>
          </div>
        </aside>
      </form>
      {dialogoCategoria}
    </>
  )
}
