import {
  CalendarCheck,
  ChartColumn,
  ClipboardCheck,
  House,
  Package,
  PackageMinus,
  ReceiptText,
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
      { etiqueta: "Ventas", icono: ReceiptText, fase: 3 },
      { etiqueta: "Resumen del día", icono: CalendarCheck, fase: 3 },
      { etiqueta: "Salidas", icono: PackageMinus, fase: 3 },
    ],
  },
  {
    titulo: "Inventario",
    secciones: [
      { etiqueta: "Productos", icono: Package, ruta: "/admin/productos" },
      { etiqueta: "Categorías", icono: Tags, ruta: "/admin/categorias" },
      { etiqueta: "Abastecimiento", icono: Truck, ruta: "/admin/abastecimientos" },
      { etiqueta: "Conteos", icono: ClipboardCheck, fase: 3 },
    ],
  },
  {
    titulo: "Tienda",
    secciones: [
      { etiqueta: "Estadísticas", icono: ChartColumn, fase: 4 },
      { etiqueta: "Dependientes", icono: Users, fase: 3 },
      { etiqueta: "Configuración", icono: Settings, fase: 3 },
    ],
  },
]
