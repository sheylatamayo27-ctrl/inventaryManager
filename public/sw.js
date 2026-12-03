/*
 * Service worker del punto de venta (sección 11.2 del plan).
 *
 * - Pantallas del POS: primero la red (siempre la versión nueva) y, sin
 *   conexión, la copia guardada.
 * - Archivos de Next (/_next/static, con nombre único por versión): de la
 *   copia guardada, sin volver a pedirlos.
 * - Fotos de productos: de la copia guardada y se actualizan en segundo plano.
 * - Las llamadas a Supabase no se tocan: de eso se encarga la cola de la tablet.
 */
const VERSION = "pos-v1"
const CACHE_PAGINAS = `${VERSION}-paginas`
const CACHE_ARCHIVOS = `${VERSION}-archivos`
const CACHE_FOTOS = `${VERSION}-fotos`
const PANTALLAS = ["/pos", "/pos/login", "/pos/venta", "/pos/ventas", "/pos/salida"]
const OTROS = ["/manifest.webmanifest", "/iconos/icono-192.png", "/iconos/icono-512.png", "/icon.svg"]
const MAX_FOTOS = 800

/** Archivos de /_next/static que usa una página o una hoja de estilos. */
function recursosDe(texto) {
  const encontrados = texto.match(/\/_next\/static\/[^"'\s)\\]+/g) || []
  return [...new Set(encontrados)]
}

/** Guarda las pantallas del POS y todo lo que necesitan para abrir sin internet. */
async function guardarPos() {
  const paginas = await caches.open(CACHE_PAGINAS)
  const archivos = await caches.open(CACHE_ARCHIVOS)
  const pendientes = new Set()

  for (const ruta of PANTALLAS) {
    const respuesta = await fetch(ruta, { cache: "no-store", credentials: "same-origin" })
    if (!respuesta.ok) throw new Error(`No se pudo guardar ${ruta}`)
    const html = await respuesta.clone().text()
    await paginas.put(ruta, respuesta)
    for (const recurso of recursosDe(html)) pendientes.add(recurso)
  }

  for (const recurso of pendientes) {
    if (await archivos.match(recurso)) continue
    const respuesta = await fetch(recurso)
    if (!respuesta.ok) continue
    if (recurso.endsWith(".css")) {
      // Las fuentes van dentro de las hojas de estilos.
      for (const fuente of recursosDe(await respuesta.clone().text())) pendientes.add(fuente)
    }
    await archivos.put(recurso, respuesta)
  }

  // Los archivos de versiones anteriores ya no hacen falta.
  for (const peticion of await archivos.keys()) {
    if (!pendientes.has(new URL(peticion.url).pathname)) await archivos.delete(peticion)
  }

  const otros = await caches.open(CACHE_PAGINAS)
  await Promise.all(OTROS.map((ruta) => fetch(ruta).then((r) => (r.ok ? otros.put(ruta, r) : null)).catch(() => null)))
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(guardarPos().then(() => self.skipWaiting()))
})

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const nombres = await caches.keys()
      await Promise.all(nombres.filter((n) => !n.startsWith(VERSION)).map((n) => caches.delete(n)))
      await self.clients.claim()
    })(),
  )
})

/** La tablet pide volver a guardar el POS (por ejemplo, tras registrarse). */
self.addEventListener("message", (evento) => {
  if (evento.data && evento.data.tipo === "GUARDAR_POS") evento.waitUntil(guardarPos().catch(() => null))
})

async function primeroLaRed(peticion, rutaGuardada) {
  const paginas = await caches.open(CACHE_PAGINAS)
  try {
    const respuesta = await fetch(peticion)
    if (respuesta.ok && respuesta.type === "basic") await paginas.put(rutaGuardada, respuesta.clone())
    return respuesta
  } catch {
    const guardada = (await paginas.match(rutaGuardada)) || (await paginas.match("/pos"))
    if (guardada) return guardada
    return new Response("Sin conexión", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })
  }
}

async function primeroLaCopia(peticion, nombreCache) {
  const cache = await caches.open(nombreCache)
  const guardada = await cache.match(peticion)
  if (guardada) return guardada
  const respuesta = await fetch(peticion)
  if (respuesta.ok) await cache.put(peticion, respuesta.clone())
  return respuesta
}

async function copiaYActualiza(peticion) {
  const cache = await caches.open(CACHE_FOTOS)
  const guardada = await cache.match(peticion)
  const nueva = fetch(peticion)
    .then(async (respuesta) => {
      if (respuesta.ok || respuesta.type === "opaque") {
        await cache.put(peticion, respuesta.clone())
        const claves = await cache.keys()
        if (claves.length > MAX_FOTOS) await cache.delete(claves[0])
      }
      return respuesta
    })
    .catch(() => guardada)
  return guardada || nueva
}

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request
  if (peticion.method !== "GET") return
  const url = new URL(peticion.url)

  if (url.origin === self.location.origin) {
    if (peticion.mode === "navigate" && (url.pathname === "/pos" || url.pathname.startsWith("/pos/"))) {
      const ruta = PANTALLAS.includes(url.pathname) ? url.pathname : "/pos"
      evento.respondWith(primeroLaRed(peticion, ruta))
      return
    }
    if (url.pathname.startsWith("/_next/static/")) {
      evento.respondWith(primeroLaCopia(peticion, CACHE_ARCHIVOS))
      return
    }
    if (OTROS.includes(url.pathname)) {
      evento.respondWith(primeroLaRed(peticion, url.pathname))
    }
    return
  }

  if (url.pathname.includes("/storage/v1/object/public/productos/")) {
    evento.respondWith(copiaYActualiza(peticion))
  }
})
