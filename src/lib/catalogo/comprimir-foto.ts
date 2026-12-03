import { TAMANO_FOTO_PX } from "./fotos"

/**
 * RF-23 · Recorta la foto al centro en un cuadrado y la reduce a WebP de
 * 600 × 600 px como máximo, en el navegador, antes de subirla. Una foto de
 * móvil de 4 MB queda en unos 40–80 KB.
 */
export async function comprimirFoto(archivo: File, calidad = 0.82): Promise<Blob> {
  if (!archivo.type.startsWith("image/")) {
    throw new Error("El archivo no es una imagen.")
  }

  const imagen = await createImageBitmap(archivo)
  const lado = Math.min(imagen.width, imagen.height)
  const destino = Math.min(lado, TAMANO_FOTO_PX)

  const lienzo = document.createElement("canvas")
  lienzo.width = destino
  lienzo.height = destino
  const contexto = lienzo.getContext("2d")
  if (!contexto) throw new Error("Este navegador no puede procesar la foto.")

  contexto.imageSmoothingQuality = "high"
  contexto.drawImage(
    imagen,
    (imagen.width - lado) / 2,
    (imagen.height - lado) / 2,
    lado,
    lado,
    0,
    0,
    destino,
    destino,
  )
  imagen.close()

  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new Error("No se pudo convertir la foto."))),
      "image/webp",
      calidad,
    )
  })
}
