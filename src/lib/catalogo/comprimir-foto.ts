import { ladoDeSalida, rectanguloFoto, type Encuadre } from "./encuadre"
import { TAMANO_FOTO_PX } from "./fotos"

/**
 * RF-23 · Guarda lo que se ve en el cuadro de encuadre como un WebP cuadrado de
 * 600 × 600 px como máximo, en el navegador, antes de subirla. Si la foto se
 * alejó para que se vea entera, el hueco queda en blanco. Una foto de móvil de
 * 4 MB queda en unos 40–80 KB.
 */
export async function recortarFoto(archivo: Blob, encuadre: Encuadre, calidad = 0.82): Promise<Blob> {
  if (!archivo.type.startsWith("image/")) {
    throw new Error("El archivo no es una imagen.")
  }

  // createImageBitmap aplica la orientación EXIF igual que <img>, así que la
  // foto guardada coincide con la vista previa.
  const imagen = await createImageBitmap(archivo)
  const dimensiones = { ancho: imagen.width, alto: imagen.height }
  const lado = ladoDeSalida(dimensiones, encuadre, TAMANO_FOTO_PX)
  const destino = rectanguloFoto(dimensiones, encuadre, lado)

  const lienzo = document.createElement("canvas")
  lienzo.width = lado
  lienzo.height = lado
  const contexto = lienzo.getContext("2d")
  if (!contexto) {
    imagen.close()
    throw new Error("Este navegador no puede procesar la foto.")
  }

  contexto.fillStyle = "#ffffff"
  contexto.fillRect(0, 0, lado, lado)
  contexto.imageSmoothingQuality = "high"
  contexto.drawImage(imagen, destino.x, destino.y, destino.ancho, destino.alto)
  imagen.close()

  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new Error("No se pudo convertir la foto."))),
      "image/webp",
      calidad,
    )
  })
}
