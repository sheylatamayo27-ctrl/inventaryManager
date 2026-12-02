/**
 * Reglas de la sesión del panel (RF-49), compartidas por el proxy y el login.
 * La sesión del POS no caduca; la del panel se cierra tras 8 horas sin uso.
 */
export const COOKIE_ACTIVIDAD = "im_actividad"
export const INACTIVIDAD_MAXIMA_MS = 8 * 60 * 60 * 1000

export const RUTA_LOGIN_PANEL = "/admin/login"
export const RUTA_INICIO_PANEL = "/admin"

/** true si la última actividad registrada es más antigua que el máximo permitido. */
export function sesionCaducada(ultimaActividad: string | undefined, ahora: number): boolean {
  if (!ultimaActividad) return false
  const instante = Number(ultimaActividad)
  if (!Number.isFinite(instante)) return true
  return ahora - instante > INACTIVIDAD_MAXIMA_MS
}

export function esRutaDelPanel(ruta: string): boolean {
  return ruta === RUTA_INICIO_PANEL || ruta.startsWith(`${RUTA_INICIO_PANEL}/`)
}
