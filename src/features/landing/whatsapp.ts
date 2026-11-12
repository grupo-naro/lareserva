import { NEGOCIO } from "./negocio"

export function linkWhatsapp(mensaje: string): string {
  return `https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent(mensaje)}`
}
