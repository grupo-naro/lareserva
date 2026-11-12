// Datos públicos del negocio, usados por la landing, el SEO y el JSON-LD.
export const NEGOCIO = {
  nombre: "La Revancha Club House",
  localidad: "Mariano Acosta",
  partido: "Merlo",
  provincia: "Buenos Aires",
  ubicacionTexto: "Mariano Acosta, Merlo, Buenos Aires",
  zonas: "Merlo, Marcos Paz, Moreno y General Rodríguez",
  lat: -34.7056585,
  lng: -58.7903214,
  whatsapp: "5491134197782",
  whatsappVisible: "11 3419-7782",
  telefonoInternacional: "+54 9 11 3419-7782",
  instagram: "https://www.instagram.com/larevancha.clubhouse",
  facebook: "https://www.facebook.com/LaRevanchaClubHouse/",
  maps: "https://maps.app.goo.gl/3SiEdVHAnhE5qyGG6",
} as const

export const MENSAJE_WHATSAPP_GENERAL = "Hola! Quiero consultar por un evento en La Revancha"

export function mensajeWhatsappPack(nombrePack: string): string {
  return `Hola! Quiero consultar por el ${nombrePack}`
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://larevancha.gruponaro.com.ar").replace(/\/$/, "")
}
