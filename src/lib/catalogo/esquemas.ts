import { z } from "zod"

/**
 * Validación del catálogo, compartida por los formularios (cliente) y las
 * acciones de servidor. Los números llegan como texto desde los campos y se
 * aceptan con coma decimal («12,5»).
 */

const UUID = z.uuid({ error: "Elige una opción de la lista." })

/** "12,50" → 12.5; "" → undefined. */
function numero(mensaje: string) {
  return z.preprocess(
    (valor) => {
      if (typeof valor === "number") return valor
      if (typeof valor !== "string") return undefined
      const limpio = valor.trim().replace(/\s/g, "").replace(",", ".")
      return limpio === "" ? undefined : Number(limpio)
    },
    z.number({ error: mensaje }).refine(Number.isFinite, { error: mensaje }),
  )
}

const dosDecimales = (valor: number) => Math.round(valor * 100) === valor * 100

export const UNIDADES_VENTA = ["unidad", "libra"] as const
export type UnidadVenta = (typeof UNIDADES_VENTA)[number]

// Categorías -------------------------------------------------------------------

export const esquemaCategoria = z.object({
  nombre: z
    .string({ error: "Escribe el nombre de la categoría." })
    .trim()
    .min(2, { error: "El nombre debe tener al menos 2 letras." })
    .max(40, { error: "El nombre puede tener como máximo 40 caracteres." }),
})

// Productos --------------------------------------------------------------------

const camposProducto = {
  nombre: z
    .string({ error: "Escribe el nombre del producto." })
    .trim()
    .min(2, { error: "El nombre debe tener al menos 2 letras." })
    .max(80, { error: "El nombre puede tener como máximo 80 caracteres." }),
  categoria_id: UUID,
  unidad_venta: z.enum(UNIDADES_VENTA, { error: "Elige si se vende por unidad o por libra." }),
  unidades_por_paquete: numero("Escribe un número entero.").optional(),
  precio_venta: numero("Escribe el precio de venta.")
    .refine((v) => v > 0, { error: "El precio debe ser mayor que 0." })
    .refine(dosDecimales, { error: "El precio admite como máximo 2 decimales." }),
  stock_minimo: numero("Escribe un número.")
    .refine((v) => v >= 0, { error: "No puede ser negativo." })
    .optional(),
  descripcion: z.string().trim().max(200, { error: "Como máximo 200 caracteres." }).optional(),
  codigo_interno: z.string().trim().max(30, { error: "Como máximo 30 caracteres." }).optional(),
}

function validarSegunUnidad(
  datos: { unidad_venta: UnidadVenta; unidades_por_paquete?: number; stock_minimo?: number },
  ctx: z.RefinementCtx,
) {
  if (datos.unidad_venta === "unidad" && datos.stock_minimo !== undefined && !Number.isInteger(datos.stock_minimo)) {
    ctx.addIssue({ code: "custom", path: ["stock_minimo"], message: "En productos por unidad debe ser un número entero." })
  }
  if (datos.unidades_por_paquete !== undefined) {
    if (datos.unidad_venta !== "unidad") {
      ctx.addIssue({ code: "custom", path: ["unidades_por_paquete"], message: "Solo para productos que se venden por unidad." })
    } else if (!Number.isInteger(datos.unidades_por_paquete) || datos.unidades_por_paquete < 2) {
      ctx.addIssue({ code: "custom", path: ["unidades_por_paquete"], message: "Debe ser un número entero de 2 o más." })
    }
  }
}

export const esquemaProducto = z.object(camposProducto).superRefine(validarSegunUnidad)

export const esquemaProductoNuevo = z
  .object({
    ...camposProducto,
    stock_inicial: numero("Escribe un número.")
      .refine((v) => v >= 0, { error: "No puede ser negativo." })
      .refine(dosDecimales, { error: "Como máximo 2 decimales." })
      .optional(),
    costo_inicial: numero("Escribe el costo por unidad.")
      .refine((v) => v > 0, { error: "El costo debe ser mayor que 0." })
      .refine(dosDecimales, { error: "Como máximo 2 decimales." })
      .optional(),
  })
  .superRefine((datos, ctx) => {
    validarSegunUnidad(datos, ctx)
    const stock = datos.stock_inicial ?? 0
    if (stock > 0 && datos.costo_inicial === undefined) {
      ctx.addIssue({ code: "custom", path: ["costo_inicial"], message: "Con stock inicial hay que indicar lo que costó cada unidad." })
    }
    if (datos.unidad_venta === "unidad" && !Number.isInteger(stock)) {
      ctx.addIssue({ code: "custom", path: ["stock_inicial"], message: "En productos por unidad debe ser un número entero." })
    }
  })

export type EntradaProducto = z.input<typeof esquemaProducto>
export type DatosProducto = z.output<typeof esquemaProducto>
export type EntradaProductoNuevo = z.input<typeof esquemaProductoNuevo>
export type DatosProductoNuevo = z.output<typeof esquemaProductoNuevo>

// Abastecimiento ---------------------------------------------------------------

export const MODOS_ABASTECIMIENTO = ["unidades", "paquetes"] as const

export const esquemaLineaAbastecimiento = z.object({
  producto_id: UUID,
  modo: z.enum(MODOS_ABASTECIMIENTO),
  cantidad: numero("Escribe la cantidad.")
    .refine((v) => v > 0, { error: "Debe ser mayor que 0." })
    .refine(dosDecimales, { error: "Como máximo 2 decimales." }),
  costo: numero("Escribe el costo.")
    .refine((v) => v > 0, { error: "Debe ser mayor que 0." })
    .refine(dosDecimales, { error: "Como máximo 2 decimales." }),
})

export const esquemaAbastecimiento = z.object({
  fecha: z.iso.date({ error: "Elige la fecha." }),
  proveedor: z.string().trim().max(80, { error: "Como máximo 80 caracteres." }).optional(),
  nota: z.string().trim().max(300, { error: "Como máximo 300 caracteres." }).optional(),
  lineas: z
    .array(esquemaLineaAbastecimiento)
    .min(1, { error: "Añade al menos un producto." })
    .max(200, { error: "Como máximo 200 productos por abastecimiento." }),
})

export type EntradaAbastecimiento = z.input<typeof esquemaAbastecimiento>
export type DatosAbastecimiento = z.output<typeof esquemaAbastecimiento>
