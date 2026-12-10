import { urlFoto } from "@/lib/catalogo/fotos"
import { cn } from "@/lib/utils"

const TAMANOS = {
  sm: "size-10 rounded-lg text-sm",
  md: "size-14 rounded-xl text-lg",
  lg: "size-28 rounded-2xl text-3xl",
  /** Ocupa todo el ancho disponible (tarjetas de la cuadrícula). */
  cuadro: "aspect-square h-auto w-full rounded-xl text-5xl",
} as const

/**
 * Foto del producto o, si no tiene, su inicial sobre verde claro. Las fotos se
 * guardan ya encuadradas en cuadrado (ver lib/catalogo/encuadre.ts), así que se
 * muestran enteras en cualquier marco cuadrado.
 */
export function FotoProducto({
  ruta,
  nombre,
  tamano = "sm",
  className,
}: {
  ruta: string | null
  nombre: string
  tamano?: keyof typeof TAMANOS
  className?: string
}) {
  const url = urlFoto(ruta)
  const clases = cn("shrink-0 overflow-hidden border border-linea bg-brote", TAMANOS[tamano], className)

  if (!url) {
    return (
      <span aria-hidden className={cn(clases, "grid place-items-center font-heading font-semibold text-hoja")}>
        {nombre.trim().charAt(0).toUpperCase()}
      </span>
    )
  }

  return (
    // Las fotos ya llegan recortadas y en WebP de 600 px: no hace falta optimizarlas otra vez.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" loading={tamano === "lg" ? "eager" : "lazy"} decoding="async" width={600} height={600} className={cn(clases, "bg-white object-cover")} />
  )
}
