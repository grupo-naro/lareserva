import { Archivo, Big_Shoulders } from "next/font/google"
import type { ActividadSlug } from "./service"

export const fuenteTitulos = Big_Shoulders({
  subsets: ["latin"],
  weight: ["700", "900"],
  variable: "--fuente-titulos",
})

export const fuenteTexto = Archivo({
  subsets: ["latin"],
  variable: "--fuente-texto",
})

// Los cuatro colores del logo identifican cada actividad en toda la web.
export const COLOR_ACTIVIDAD: Record<ActividadSlug, string> = {
  hidrogel: "#E5432F",
  "zona-gamer": "#2F8FD8",
  futbol: "#7AC943",
  "voley-playa": "#F29A2E",
  minigolf: "#7AC943",
  quincho: "#F29A2E",
  pileta: "#2F8FD8",
}

export function colorDe(slug: string): string {
  return COLOR_ACTIVIDAD[slug as ActividadSlug] ?? "#E5432F"
}
