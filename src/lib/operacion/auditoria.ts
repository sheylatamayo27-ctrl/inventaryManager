/**
 * Convierte cada fila de auditoría en una frase («Anuló la venta T1-0004:
 * producto equivocado») para que el admin la lea sin saber de bases de datos.
 */
type Fila = Record<string, unknown> | null

/** `enlace`: pantalla con el detalle de lo que se registró, si la hay. */
export type EntradaLegible = { accion: string; detalle?: string; enlace?: string }

const ETIQUETA_TABLA: Record<string, string> = {
  productos: "Productos",
  categorias: "Categorías",
  perfiles: "Usuarios",
  equipos: "Tablets",
  configuracion: "Configuración",
  ventas: "Ventas",
  salidas: "Salidas",
  abastecimientos: "Abastecimiento",
  conteos: "Conteos",
  movimientos: "Ajustes de stock",
}

export const TABLAS_AUDITADAS = Object.entries(ETIQUETA_TABLA).map(([valor, etiqueta]) => ({ valor, etiqueta }))

const CAMPOS: Record<string, string> = {
  nombre: "nombre",
  precio_venta: "precio",
  stock_minimo: "stock mínimo",
  categoria_id: "categoría",
  descripcion: "descripción",
  // Columnas ya borradas: siguen aquí para leer bien los registros antiguos.
  codigo_interno: "código interno",
  unidades_por_paquete: "unidades por paquete",
  foto_path: "foto",
  activo: "estado",
  activa: "estado",
  orden: "orden",
  nombre_tienda: "nombre de la tienda",
}

const IGNORADOS = new Set(["actualizado_en", "nombre_normalizado", "creado_en", "ultima_sincronizacion"])

function texto(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—"
  if (typeof valor === "boolean") return valor ? "activo" : "inactivo"
  if (Array.isArray(valor)) return valor.join(", ")
  return String(valor)
}

/** Campos que cambiaron, con su valor anterior y el nuevo. */
export function cambios(antes: Fila, despues: Fila): string[] {
  if (!antes || !despues) return []
  return Object.keys(despues)
    .filter((clave) => !IGNORADOS.has(clave) && JSON.stringify(antes[clave]) !== JSON.stringify(despues[clave]))
    .map((clave) =>
      clave === "foto_path" ? "cambió la foto" : `${CAMPOS[clave] ?? clave}: ${texto(antes[clave])} → ${texto(despues[clave])}`,
    )
}

export function describirAuditoria(
  entrada: { tabla: string; accion: string; antes: unknown; despues: unknown; registro_id?: string | null },
  nombreProducto: (id: string) => string,
): EntradaLegible {
  const antes = entrada.antes as Fila
  const despues = entrada.despues as Fila
  const nombre = texto(despues?.nombre ?? antes?.nombre)
  const lista = cambios(antes, despues)

  switch (entrada.tabla) {
    case "productos":
      if (entrada.accion === "insert") return { accion: `Creó el producto «${nombre}»` }
      if (entrada.accion === "delete") return { accion: `Borró el producto «${nombre}»` }
      if (antes?.activo !== despues?.activo) return { accion: `${despues?.activo ? "Activó" : "Desactivó"} el producto «${nombre}»` }
      return { accion: `Editó el producto «${nombre}»`, detalle: lista.join(" · ") }
    case "categorias":
      if (entrada.accion === "insert") return { accion: `Creó la categoría «${nombre}»` }
      if (entrada.accion === "delete") return { accion: `Borró la categoría «${nombre}»` }
      return { accion: `Editó la categoría «${nombre}»`, detalle: lista.join(" · ") }
    case "perfiles": {
      const rol = despues?.rol === "equipo" ? "la cuenta de una tablet" : `la cuenta de ${nombre}`
      if (entrada.accion === "insert") return { accion: `Creó ${rol}`, detalle: despues?.rol === "equipo" ? undefined : `Usuario ${texto(despues?.usuario)}` }
      if (antes?.activo !== despues?.activo) return { accion: `${despues?.activo ? "Activó" : "Desactivó"} a ${nombre}` }
      if (antes?.version_contrasena !== despues?.version_contrasena) return { accion: `Cambió la contraseña de ${nombre}` }
      return { accion: `Editó la cuenta de ${nombre}`, detalle: lista.filter((c) => !c.startsWith("version_contrasena") && !c.startsWith("correo")).join(" · ") || undefined }
    }
    case "equipos":
      if (entrada.accion === "insert") return { accion: `Registró la tablet ${texto(despues?.codigo)} · ${nombre}` }
      if (antes?.activo && !despues?.activo) return { accion: `Dio de baja la tablet ${texto(despues?.codigo)} · ${nombre}` }
      return { accion: `Editó la tablet ${texto(despues?.codigo)}`, detalle: lista.join(" · ") }
    case "configuracion":
      return { accion: "Cambió la configuración", detalle: lista.join(" · ") }
    case "ventas":
      if (entrada.accion === "insert") {
        return {
          accion: `Procesó la venta ${texto(despues?.numero)} (${texto(despues?.total)} CUP)`,
          enlace: entrada.registro_id ? `/admin/ventas/${entrada.registro_id}` : undefined,
        }
      }
      if (despues?.estado === "anulada" && antes?.estado !== "anulada") {
        return { accion: `Anuló la venta ${texto(despues?.numero)} (${texto(despues?.total)} CUP)`, detalle: texto(despues?.motivo_anulacion) }
      }
      return { accion: `Cambió la venta ${texto(despues?.numero)}`, detalle: lista.join(" · ") }
    case "salidas":
      if (despues?.estado === "anulada" && antes?.estado !== "anulada") {
        return { accion: `Anuló una salida de ${nombreProducto(texto(despues?.producto_id))}`, detalle: texto(despues?.motivo_anulacion) }
      }
      return { accion: "Cambió una salida", detalle: lista.join(" · ") }
    case "abastecimientos":
      return {
        accion: `Registró una entrada de mercancía (${texto(despues?.total)} CUP)`,
        detalle: despues?.proveedor ? `Proveedor: ${texto(despues.proveedor)}` : undefined,
        enlace: entrada.registro_id ? `/admin/entradas/${entrada.registro_id}` : undefined,
      }
    case "conteos":
      return { accion: despues?.estado === "confirmado" ? "Confirmó un conteo" : despues?.estado === "cancelado" ? "Canceló un conteo" : "Cambió un conteo" }
    case "movimientos": {
      const cantidad = Number(despues?.cantidad ?? 0)
      return {
        accion: `Ajustó el stock de ${nombreProducto(texto(despues?.producto_id))} (${cantidad > 0 ? "+" : ""}${texto(despues?.cantidad)})`,
        detalle: texto(despues?.motivo),
      }
    }
    default:
      return { accion: `${entrada.accion} en ${entrada.tabla}`, detalle: lista.join(" · ") || undefined }
  }
}

export function etiquetaTabla(tabla: string) {
  return ETIQUETA_TABLA[tabla] ?? tabla
}
