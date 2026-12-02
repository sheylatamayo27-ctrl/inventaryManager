import { z } from "zod"

// Variables públicas: Next las incrusta en el cliente al compilar, por eso se
// leen una a una (no con process.env completo).
const esquemaPublico = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL debe ser una URL" }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20, {
    error: "Falta NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example)",
  }),
})

export const env = esquemaPublico.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
})
