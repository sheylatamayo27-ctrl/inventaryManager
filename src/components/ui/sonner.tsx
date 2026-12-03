"use client"

import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

/** Avisos breves («Producto guardado»). La app solo tiene tema claro. */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-4 text-bosque" />,
        info: <Info className="size-4" />,
        warning: <TriangleAlert className="size-4 text-aviso" />,
        error: <OctagonX className="size-4 text-error" />,
        loading: <Loader2 className="size-4 animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border-linea !font-sans !text-[0.95rem] !text-tinta !shadow-tarjeta",
        },
      }}
      {...props}
    />
  )
}
