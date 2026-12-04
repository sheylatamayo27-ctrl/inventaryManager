// Tipos de la base de datos. Parten de los que genera Supabase y se ajustan a
// los permisos reales: Insert/Update solo existen donde RLS y los GRANT dejan
// escribir directamente; lo demás se escribe con funciones RPC.
// Actualizar con cada migración.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      abastecimiento_lineas: {
        Row: {
          abastecimiento_id: string
          cantidad: number
          costo_paquete: number | null
          costo_promedio_anterior: number
          costo_promedio_nuevo: number
          costo_unitario: number
          id: number
          paquetes: number | null
          producto_id: string
          subtotal: number
        }
        Insert: never
        Update: never
        Relationships: []
      }
      abastecimientos: {
        Row: {
          creado_en: string
          fecha: string
          id: string
          nota: string | null
          proveedor: string | null
          total: number
          usuario_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      auditoria: {
        Row: {
          accion: string
          antes: Json | null
          creado_en: string
          despues: Json | null
          id: number
          registro_id: string | null
          tabla: string
          usuario_id: string | null
        }
        Insert: never
        Update: never
        Relationships: []
      }
      categorias: {
        Row: {
          activa: boolean
          actualizado_en: string
          creado_en: string
          id: string
          nombre: string
          nombre_normalizado: string
          orden: number
        }
        Insert: {
          activa?: boolean
          id?: string
          nombre: string
          orden?: number
        }
        Update: {
          activa?: boolean
          nombre?: string
          orden?: number
        }
        Relationships: []
      }
      configuracion: {
        Row: {
          actualizado_en: string
          billetes_rapidos: number[]
          dias_cobertura_alerta: number
          dias_reposicion: number
          dias_sin_movimiento: number
          id: boolean
          limite_salidas_semana: number
          logo_path: string | null
          nombre_tienda: string
          peso_maximo_aviso: number
        }
        Insert: never
        Update: {
          billetes_rapidos?: number[]
          dias_cobertura_alerta?: number
          dias_reposicion?: number
          dias_sin_movimiento?: number
          limite_salidas_semana?: number
          logo_path?: string | null
          nombre_tienda?: string
          peso_maximo_aviso?: number
        }
        Relationships: []
      }
      conteo_lineas: {
        Row: {
          cantidad_contada: number | null
          contado_en: string | null
          conteo_id: string
          costo_unitario: number | null
          diferencia: number | null
          id: number
          producto_id: string
          stock_sistema: number | null
        }
        Insert: never
        Update: {
          cantidad_contada?: number | null
          contado_en?: string | null
        }
        Relationships: []
      }
      conteos: {
        Row: {
          actualizado_en: string
          alcance: Database["public"]["Enums"]["alcance_conteo"]
          categoria_id: string | null
          confirmado_en: string | null
          creado_en: string
          creado_por: string
          estado: Database["public"]["Enums"]["estado_conteo"]
          id: string
        }
        Insert: never
        Update: {
          estado?: Database["public"]["Enums"]["estado_conteo"]
        }
        Relationships: []
      }
      equipos: {
        Row: {
          activo: boolean
          actualizado_en: string
          codigo: string
          creado_en: string
          cuenta_id: string
          id: string
          nombre: string
          ultima_sincronizacion: string | null
        }
        Insert: never
        Update: never
        Relationships: []
      }
      historial_precios: {
        Row: {
          creado_en: string
          id: number
          precio_anterior: number
          precio_nuevo: number
          producto_id: string
          usuario_id: string | null
        }
        Insert: never
        Update: never
        Relationships: []
      }
      intentos_acceso: {
        Row: {
          correo: string
          creado_en: string
          equipo_id: string
          exito: boolean
          id: number
        }
        Insert: never
        Update: never
        Relationships: []
      }
      movimientos: {
        Row: {
          cantidad: number
          costo_unitario: number
          equipo_id: string | null
          id: number
          motivo: string | null
          ocurrido_en: string
          producto_id: string
          referencia_id: string | null
          referencia_tipo: string
          registrado_en: string
          stock_resultante: number
          tipo: Database["public"]["Enums"]["tipo_movimiento"]
          usuario_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      notas_dia: {
        Row: {
          actualizado_en: string
          fecha: string
          nota: string
          usuario_id: string
        }
        Insert: {
          fecha: string
          nota: string
          usuario_id: string
        }
        Update: {
          nota?: string
          usuario_id?: string
        }
        Relationships: []
      }
      perfiles: {
        Row: {
          activo: boolean
          actualizado_en: string
          correo: string
          creado_en: string
          desactivado_en: string | null
          id: string
          nombre: string
          rol: Database["public"]["Enums"]["rol_usuario"]
          usuario: string
          version_contrasena: number
        }
        Insert: never
        Update: never
        Relationships: []
      }
      productos: {
        Row: {
          activo: boolean
          actualizado_en: string
          categoria_id: string
          codigo_interno: string | null
          costo_promedio: number
          creado_en: string
          descripcion: string | null
          foto_path: string | null
          id: string
          nombre: string
          nombre_normalizado: string
          precio_venta: number
          stock_actual: number
          stock_minimo: number
          unidad_venta: Database["public"]["Enums"]["unidad_venta"]
          unidades_por_paquete: number | null
        }
        Insert: {
          activo?: boolean
          categoria_id: string
          codigo_interno?: string | null
          descripcion?: string | null
          foto_path?: string | null
          nombre: string
          precio_venta: number
          stock_minimo?: number
          unidad_venta: Database["public"]["Enums"]["unidad_venta"]
          unidades_por_paquete?: number | null
        }
        Update: {
          activo?: boolean
          categoria_id?: string
          codigo_interno?: string | null
          descripcion?: string | null
          foto_path?: string | null
          nombre?: string
          precio_venta?: number
          stock_minimo?: number
          unidad_venta?: Database["public"]["Enums"]["unidad_venta"]
          unidades_por_paquete?: number | null
        }
        Relationships: []
      }
      salidas: {
        Row: {
          anulada_en: string | null
          anulada_por: string | null
          cantidad: number
          costo_unitario: number
          equipo_id: string | null
          estado: Database["public"]["Enums"]["estado_salida"]
          id: string
          motivo: Database["public"]["Enums"]["motivo_salida"]
          motivo_anulacion: string | null
          nota: string | null
          ocurrido_en: string
          producto_id: string
          registrado_en: string
          usuario_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      venta_lineas: {
        Row: {
          cantidad: number
          costo_unitario: number
          id: number
          nombre_producto: string
          precio_unitario: number
          producto_id: string
          subtotal: number
          unidad_venta: Database["public"]["Enums"]["unidad_venta"]
          venta_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      ventas: {
        Row: {
          anulada_en: string | null
          anulada_por: string | null
          equipo_id: string
          estado: Database["public"]["Enums"]["estado_venta"]
          id: string
          motivo_anulacion: string | null
          numero: string
          ocurrido_en: string
          registrado_en: string
          requiere_revision: boolean
          total: number
          vendedor_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      anular_salida: { Args: { p_motivo: string; p_salida_id: string }; Returns: Json }
      anular_venta: { Args: { p_motivo: string; p_venta_id: string }; Returns: Json }
      cambios_desde: { Args: { p_desde?: string }; Returns: Json }
      confirmar_conteo: { Args: { p_conteo_id: string }; Returns: Json }
      cambiar_contrasena_dependiente: { Args: { p_contrasena: string; p_id: string }; Returns: undefined }
      cambiar_estado_dependiente: { Args: { p_activo: boolean; p_id: string }; Returns: undefined }
      crear_dependiente: { Args: { p_contrasena: string; p_nombre: string; p_usuario: string }; Returns: Json }
      crear_producto: { Args: { p_producto: Json }; Returns: Json }
      dar_de_baja_equipo: { Args: { p_id: string }; Returns: undefined }
      estadisticas: { Args: { p_desde: string; p_hasta: string }; Returns: Json }
      crear_conteo: {
        Args: { p_alcance: Database["public"]["Enums"]["alcance_conteo"]; p_categoria_id?: string }
        Returns: string
      }
      descuadres_stock: {
        Args: Record<PropertyKey, never>
        Returns: { nombre: string; producto_id: string; stock_actual: number; stock_kardex: number }[]
      }
      registrar_abastecimiento: { Args: { p_abastecimiento: Json }; Returns: Json }
      registrar_ajuste: {
        Args: { p_cantidad_real: number; p_motivo: string; p_producto_id: string }
        Returns: Json
      }
      renombrar_dependiente: { Args: { p_id: string; p_nombre: string }; Returns: undefined }
      registrar_equipo: { Args: { p_contrasena: string; p_nombre: string }; Returns: Json }
      registrar_salida: { Args: { p_salida: Json }; Returns: Json }
      registrar_venta: { Args: { p_venta: Json }; Returns: Json }
      resumen_dia: { Args: { p_fecha?: string }; Returns: Json }
      verificar_credenciales: { Args: { p_contrasena: string; p_correo: string }; Returns: Json }
    }
    Enums: {
      alcance_conteo: "todo" | "categoria"
      estado_conteo: "abierto" | "confirmado" | "cancelado"
      estado_salida: "registrada" | "anulada"
      estado_venta: "completada" | "anulada"
      motivo_salida: "rotura" | "faltante" | "consumo_interno" | "muestra" | "otro"
      rol_usuario: "admin" | "dependiente" | "equipo"
      tipo_movimiento: "entrada" | "venta" | "salida" | "reversion_venta" | "reversion_salida" | "ajuste"
      unidad_venta: "unidad" | "libra"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type EsquemaPublico = Database["public"]

export type Tabla<T extends keyof EsquemaPublico["Tables"]> = EsquemaPublico["Tables"][T]["Row"]
export type Enum<T extends keyof EsquemaPublico["Enums"]> = EsquemaPublico["Enums"][T]
