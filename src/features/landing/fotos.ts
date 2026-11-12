import type { ActividadSlug } from "./service"

// Fotos fijas de la web pública (en public/fotos, sin metadatos EXIF).
// `soloTarjeta`: tienen texto o logo impreso encima, así que no sirven de
// portada (hero ni portada de pack), solo para tarjetas y galería.
export interface Foto {
  clave: string
  src: string
  alt: string
  actividad: ActividadSlug
  ancho: number
  alto: number
  soloTarjeta: boolean
}

function foto(
  clave: string,
  actividad: ActividadSlug,
  ancho: number,
  alto: number,
  alt: string,
  soloTarjeta = false
): Foto {
  return { clave, src: `/fotos/${clave}.jpg`, alt, actividad, ancho, alto, soloTarjeta }
}

export const FOTOS: Foto[] = [
  foto("hidrogel-auto", "hidrogel", 1067, 1600, "Chico con máscara apuntando con una marcadora de hidrogel desde un auto viejo en La Revancha, Mariano Acosta"),
  foto("hidrogel-grupo-atardecer", "hidrogel", 1080, 720, "Grupo de chicos con chalecos y marcadoras de hidrogel al atardecer en La Revancha Club House"),
  foto("hidrogel-grupo-adolescentes", "hidrogel", 1600, 1066, "Grupo de adolescentes posando con equipo de hidrogel en el campo de juego de La Revancha"),
  foto("hidrogel-grupo-mixto", "hidrogel", 1481, 904, "Grupo de amigos y amigas con chalecos y marcadoras después de jugar hidrogel en Merlo"),
  foto("hidrogel-grupo-familia", "hidrogel", 1080, 720, "Familia y amigos de todas las edades listos para jugar hidrogel en La Revancha"),
  foto("hidrogel-grupo-amigos", "hidrogel", 1382, 994, "Grupo de jóvenes con equipo completo de hidrogel en el campo con trincheras de cubiertas"),
  foto("zona-gamer-pantalla", "zona-gamer", 1067, 1600, "Nena jugando con pistolas de luz frente a una pantalla en la zona gamer de La Revancha"),
  foto("zona-gamer-pistola", "zona-gamer", 1067, 1600, "Pistola de luz apuntando a la pantalla de un juego en la zona gamer con luces verdes"),
  foto("futbol-grupo-cancha", "futbol", 1080, 720, "Grupo de chicos posando en la cancha de fútbol de césped sintético de La Revancha"),
  foto("futbol-grupo-arco", "futbol", 1600, 1066, "Chicos y familias festejando frente al arco en la cancha de fútbol de La Revancha, Mariano Acosta"),
  foto("futbol-jugando", "futbol", 962, 683, "Chicos jugando un partido en la cancha de fútbol sintético de La Revancha"),
  foto("voley-playa-grupo", "voley-playa", 1200, 1600, "Grupo de amigos en la cancha de vóley de arena de La Revancha Club House", true),
  foto("quincho", "quincho", 1080, 1350, "Quincho al aire libre con techo de paja y mesas, junto a la cancha de fútbol", true),
  foto("pileta", "pileta", 1080, 1350, "Pileta al aire libre de La Revancha Club House en un día de sol", true),
]

export const FOTO_HERO: Foto = FOTOS[0]

// Imagen horizontal para la vista previa al compartir el link (WhatsApp,
// Facebook): 1200x630 y liviana. No es parte del catálogo de la web.
export const FOTO_OG = {
  src: "/fotos/compartir.jpg",
  ancho: 1200,
  alto: 630,
  alt: "Grupo de adolescentes con equipo de hidrogel en La Revancha Club House, Mariano Acosta",
}

export function fotosDe(actividad: ActividadSlug): Foto[] {
  return FOTOS.filter((f) => f.actividad === actividad)
}

export function getFoto(clave: string): Foto | undefined {
  return FOTOS.find((f) => f.clave === clave)
}

export function esFotoPortadaValida(clave: string): boolean {
  const f = getFoto(clave)
  return !!f && !f.soloTarjeta
}
