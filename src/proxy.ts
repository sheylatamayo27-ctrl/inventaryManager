import type { NextRequest } from "next/server"

import { actualizarSesion } from "@/lib/supabase/proxy"

export async function proxy(peticion: NextRequest) {
  return actualizarSesion(peticion)
}

export const config = {
  matcher: ["/admin/:path*"],
}
