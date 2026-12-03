import { env } from "@/lib/env"

export const BUCKET_FOTOS = "productos"
export const TAMANO_FOTO_PX = 600
export const PESO_MAXIMO_FOTO = 2 * 1024 * 1024

/** URL pública de una foto del bucket (lectura pública, sin datos sensibles). */
export function urlFoto(ruta: string | null | undefined): string | null {
  if (!ruta) return null
  return `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET_FOTOS}/${ruta}`
}
