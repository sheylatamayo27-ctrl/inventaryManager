import {
  CalendarCheck,
  ChartColumn,
  ClipboardCheck,
  House,
  Package,
  PackageMinus,
  ReceiptText,
  History,
  Settings,
  Tags,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react"

export type Seccion = {
  etiqueta: string
  icono: LucideIcon
  /** Ruta de la pantalla; sin ruta, la sección aún no está construida. */
  ruta?: string
  /** Fase de la hoja de ruta en la que llega (sección 17 del plan). */
  fase?: number
}

export type GrupoSecciones = { titulo: string; secciones: Seccion[] }

export const GRUPOS_DEL_PANEL: GrupoSecciones[] = [
  {
    titulo: "Día a día",
    secciones: [
      { etiqueta: "Inicio", icono: House, ruta: "/admin" },
      { etiqueta: "Ventas", icono: ReceiptText, ruta: "/admin/ventas" },
      { etiqueta: "Resumen del día", icono: CalendarCheck, ruta: "/admin/resumen-dia" },
      { etiqueta: "Salidas", icono: PackageMinus, ruta: "/admin/salidas" },
    ],
  },
  {
    titulo: "Inventario",
    secciones: [
      { etiqueta: "Productos", icono: Package, ruta: "/admin/productos" },
      { etiqueta: "Categorías", icono: Tags, ruta: "/admin/categorias" },
      { etiqueta: "Abastecimiento", icono: Truck, ruta: "/admin/abastecimientos" },
      { etiqueta: "Conteos", icono: ClipboardCheck, ruta: "/admin/conteos" },
    ],
  },
  {
    titulo: "Tienda",
    secciones: [
      { etiqueta: "Estadísticas", icono: ChartColumn, ruta: "/admin/estadisticas" },
      { etiqueta: "Dependientes", icono: Users, ruta: "/admin/dependientes" },
      { etiqueta: "Auditoría", icono: History, ruta: "/admin/auditoria" },
      { etiqueta: "Configuración", icono: Settings, ruta: "/admin/configuracion" },
    ],
  },
]
