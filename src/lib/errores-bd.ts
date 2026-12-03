/**
 * Traduce los errores de la base de datos a mensajes para personas: qué pasó y
 * qué hacer. Las funciones RPC lanzan códigos en MAYÚSCULAS (P0001); Postgres
 * lanza códigos SQLSTATE con el nombre de la restricción en el mensaje.
 */
export type ErrorBD = { code?: string; message?: string; details?: string }

const MENSAJES_RPC: Record<string, string> = {
  NO_AUTORIZADO: "Tu cuenta no tiene permiso para hacer esto.",
  CANTIDAD_INVALIDA: "La cantidad debe ser mayor que 0 y tener como máximo 2 decimales.",
  CANTIDAD_DEBE_SER_ENTERA: "Este producto se vende por unidad: la cantidad tiene que ser un número entero.",
  IMPORTE_INVALIDO: "El importe debe ser mayor que 0 y tener como máximo 2 decimales.",
  PAQUETE_NO_CONFIGURADO: "Ese producto no tiene unidades por paquete. Regístralo en unidades o configura el paquete.",
  UNIDAD_VENTA_BLOQUEADA:
    "No se puede cambiar entre unidad y libra porque el producto ya tiene movimientos. Crea un producto nuevo.",
  PRODUCTO_NO_EXISTE: "Uno de los productos ya no existe. Recarga la página.",
  ABASTECIMIENTO_SIN_LINEAS: "Añade al menos un producto.",
  MODO_INVALIDO: "Elige si la línea va en unidades o en paquetes.",
  MOTIVO_OBLIGATORIO: "Escribe un motivo de 3 a 300 caracteres.",
  // Punto de venta
  TOTAL_NO_CUADRA: "El total no coincide con la suma de los productos. Vuelve a hacer la venta.",
  VENTA_SIN_LINEAS: "La venta no tiene productos.",
  DATOS_INCOMPLETOS: "Faltan datos de la operación. Vuelve a hacerla.",
  OPERADOR_INVALIDO: "El usuario no existe o estaba desactivado en ese momento.",
  NOTA_OBLIGATORIA: "Con el motivo «Otro» hay que escribir una nota.",
  VENTA_DE_OTRO_EQUIPO: "Esa venta la registró otra tablet.",
  EQUIPO_NO_AUTORIZADO: "Esta tablet fue dada de baja. Pide al administrador que la registre de nuevo.",
  NOMBRE_EQUIPO_INVALIDO: "El nombre del equipo debe tener de 2 a 60 caracteres.",
  CORREO_EN_USO: "Ese correo ya lo usa otra cuenta.",
  // Operación del panel
  VENTA_NO_EXISTE: "Esa venta no existe. Recarga la página.",
  VENTA_YA_ANULADA: "Esa venta ya estaba anulada.",
  SALIDA_NO_EXISTE: "Esa salida no existe. Recarga la página.",
  SALIDA_YA_ANULADA: "Esa salida ya estaba anulada.",
  CATEGORIA_OBLIGATORIA: "Elige la categoría que vas a contar.",
  CONTEO_ABIERTO_EXISTE: "Ya hay un conteo abierto. Confírmalo o cancélalo antes de empezar otro.",
  CONTEO_NO_ABIERTO: "Ese conteo ya no está abierto.",
  NOMBRE_INVALIDO: "El nombre debe tener de 2 a 80 caracteres.",
  USUARIO_INVALIDO: "El usuario debe tener de 3 a 30 caracteres: letras sin tildes, números, punto o guion.",
  USUARIO_RESERVADO: "Ese usuario está reservado para las tablets. Elige otro.",
  USUARIO_EN_USO: "Ya hay alguien con ese usuario. Elige otro.",
  CONTRASENA_CORTA: "La contraseña debe tener al menos 6 caracteres.",
  DEPENDIENTE_NO_EXISTE: "Ese dependiente no existe. Recarga la página.",
  EQUIPO_NO_EXISTE: "Esa tablet no existe o ya estaba dada de baja.",
}

const MENSAJES_RESTRICCION: Record<string, string> = {
  productos_nombre_activo_unico: "Ya hay un producto activo con ese nombre.",
  productos_codigo_interno_unico: "Ese código interno ya lo usa otro producto.",
  categorias_nombre_unico: "Ya existe una categoría con ese nombre.",
  productos_enteros_si_por_unidad: "En productos por unidad, el stock mínimo tiene que ser un número entero.",
  productos_paquete_solo_por_unidad: "Las unidades por paquete solo se usan en productos por unidad.",
  productos_categoria_id_fkey: "No se puede borrar la categoría porque tiene productos. Desactívala en su lugar.",
  configuracion_nombre_tienda_check: "El nombre de la tienda debe tener de 2 a 60 caracteres.",
  configuracion_billetes_rapidos_check: "Pon entre 1 y 8 billetes rápidos.",
  notas_dia_nota_check: "La nota debe tener de 1 a 500 caracteres.",
  conteo_lineas_cantidad_contada_check: "La cantidad contada no puede ser negativa.",
}

export const MENSAJE_ERROR_GENERICO = "No se pudo guardar. Revisa la conexión a internet e inténtalo de nuevo."

export function mensajeErrorBD(error: ErrorBD | null | undefined): string {
  if (!error) return MENSAJE_ERROR_GENERICO

  const texto = `${error.message ?? ""} ${error.details ?? ""}`
  const restriccion = Object.keys(MENSAJES_RESTRICCION).find((nombre) => texto.includes(nombre))
  if (restriccion) return MENSAJES_RESTRICCION[restriccion]

  const codigoRpc = error.message?.trim()
  if (codigoRpc && MENSAJES_RPC[codigoRpc]) return MENSAJES_RPC[codigoRpc]

  if (error.code === "42501") return MENSAJES_RPC.NO_AUTORIZADO
  return MENSAJE_ERROR_GENERICO
}
