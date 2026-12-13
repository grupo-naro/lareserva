import type { Metadata } from "next"
import { listActividadesActivas, listPacksActivos } from "@/features/landing/service"
import { FOTO_OG } from "@/features/landing/fotos"
import { WebPublica } from "@/features/landing/components/WebPublica"
import { JsonLdNegocio } from "@/features/landing/components/JsonLdNegocio"
import {
  Actividades,
  Galeria,
  Hero,
  IdealPara,
  Packs,
  PreguntasFrecuentes,
  ReservaCancha,
  Ubicacion,
} from "@/features/landing/components/Secciones"

const DESCRIPCION =
  "Cumpleaños, despedidas de año y eventos con hidrogel, zona gamer, fútbol, vóley playa, minigolf, quincho y pileta en Mariano Acosta, Merlo. Cerca de Marcos Paz, Moreno y General Rodríguez."

export const metadata: Metadata = {
  title: { absolute: "La Revancha Club House | Cumpleaños y eventos con hidrogel en Mariano Acosta, Merlo" },
  description: DESCRIPCION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "La Revancha Club House",
    title: "Cumpleaños y eventos en La Revancha Club House",
    description: DESCRIPCION,
    url: "/",
    images: [{ url: FOTO_OG.src, width: FOTO_OG.ancho, height: FOTO_OG.alto, alt: FOTO_OG.alt }],
  },
  twitter: { card: "summary_large_image" },
}

export default async function LandingPage() {
  const [actividades, packs] = await Promise.all([listActividadesActivas(), listPacksActivos()])
  return (
    <WebPublica>
      <JsonLdNegocio />
      <Hero />
      <IdealPara />
      <ReservaCancha />
      <Packs packs={packs} />
      <Actividades actividades={actividades} />
      <Galeria />
      <PreguntasFrecuentes />
      <Ubicacion />
    </WebPublica>
  )
}
