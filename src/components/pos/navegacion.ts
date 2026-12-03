export type RutaPos = "/pos" | "/pos/venta" | "/pos/ventas" | "/pos/salida" | "/pos/login"

/**
 * Cambia de pantalla sin pedir nada al servidor: el POS es una sola página que
 * funciona sin internet. Next sincroniza usePathname con el historial del navegador.
 */
export function irA(ruta: RutaPos, { reemplazar = false } = {}) {
  if (window.location.pathname === ruta) return
  if (reemplazar) window.history.replaceState(null, "", ruta)
  else window.history.pushState(null, "", ruta)
}
