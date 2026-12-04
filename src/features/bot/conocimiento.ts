import { listActividadesActivas, listPacksActivos, armarDetallePack } from "@/features/landing/service"
import { NEGOCIO, siteUrl } from "@/features/landing/negocio"
import { getConfigBot, listMensajesBot, type ConfigBotData } from "./service"
import type { MensajesBot } from "./decidir"

// Todo lo que el bot sabe: config, mensajes prearmados y la información de la
// web (actividades y packs). Sin precios: se pasan por WhatsApp.
export interface Conocimiento {
  config: ConfigBotData
  mensajes: MensajesBot
  actividades: { nombre: string; descripcion: string; edadMinima: number | null; reglas: string[] }[]
  packs: {
    nombre: string
    descripcion: string
    incluye: { nombre: string; duracion: string | null }[]
    detalles: string[]
    url: string
  }[]
  negocio: { nombre: string; ubicacion: string; maps: string; instagram: string; web: string }
}

export async function armarConocimiento(): Promise<Conocimiento> {
  const [config, mensajes, actividades, packs] = await Promise.all([
    getConfigBot(),
    listMensajesBot(),
    listActividadesActivas(),
    listPacksActivos(),
  ])
  const activos = mensajes.filter((m) => m.activo)
  const unico = (tipo: "derivacion" | "alquiler_cancha") => activos.find((m) => m.tipo === tipo)?.texto ?? ""

  return {
    config,
    mensajes: {
      presentacion: activos.filter((m) => m.tipo === "presentacion").sort((a, b) => a.orden - b.orden).map((m) => m.texto),
      derivacion: unico("derivacion"),
      alquilerCancha: unico("alquiler_cancha"),
    },
    actividades: actividades.map((a) => ({
      nombre: a.nombre,
      descripcion: a.descripcion,
      edadMinima: a.edadMinima,
      reglas: a.reglas,
    })),
    packs: packs.map((p) => ({
      nombre: p.nombre,
      descripcion: p.descripcion,
      incluye: armarDetallePack(p).incluye,
      detalles: p.detalles,
      url: `${siteUrl()}/packs/${p.slug}`,
    })),
    negocio: {
      nombre: NEGOCIO.nombre,
      ubicacion: NEGOCIO.ubicacionTexto,
      maps: NEGOCIO.maps,
      instagram: NEGOCIO.instagram,
      web: siteUrl(),
    },
  }
}
