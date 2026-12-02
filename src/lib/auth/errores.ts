/**
 * Mensajes de error del inicio de sesión: qué pasó y qué hacer, sin disculpas
 * ni códigos técnicos.
 */
const MENSAJES_POR_CODIGO: Record<string, string> = {
  invalid_credentials: "El correo o la contraseña no son correctos.",
  user_banned: "Esta cuenta está desactivada. Habla con el administrador.",
  over_request_rate_limit: "Demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.",
  email_not_confirmed: "Esta cuenta aún no está confirmada. Revisa tu correo.",
}

export const MENSAJE_SIN_ACCESO_AL_PANEL =
  "Esta cuenta no tiene acceso al panel. Las cuentas de dependiente entran desde la tablet de la tienda."

export const MENSAJE_SIN_CONEXION =
  "No se pudo conectar con el servidor. Revisa la conexión a internet y vuelve a intentarlo."

export function mensajeErrorDeAcceso(codigo: string | undefined): string {
  return (codigo && MENSAJES_POR_CODIGO[codigo]) || MENSAJE_SIN_CONEXION
}
