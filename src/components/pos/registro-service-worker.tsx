"use client"

import { useEffect } from "react"

/**
 * Registra el service worker que guarda el POS para abrirlo sin internet.
 * En desarrollo no se registra, para no servir versiones viejas mientras se programa.
 */
export function RegistroServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return
    navigator.serviceWorker.register("/sw.js", { scope: "/pos", updateViaCache: "none" }).catch(() => {
      // Sin service worker el POS funciona igual con conexión; solo no abre sin internet.
    })
  }, [])
  return null
}
