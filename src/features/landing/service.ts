import { prisma } from "@/lib/prisma"
import type { Actividad } from "@prisma/client"

export type ActividadSlug =
  | "hidrogel"
  | "zona-gamer"
  | "futbol"
  | "voley-playa"
  | "minigolf"
  | "quincho"
  | "pileta"

// Misma data que la migración `landing`: textos genéricos, sin edad ni
// reglas. Se usa para sembrar bases nuevas (y en los tests).
const ACTIVIDADES_INICIALES: {
  slug: ActividadSlug
  nombre: string
  descripcionCorta: string
  descripcion: string
}[] = [
  {
    slug: "hidrogel",
    nombre: "Hidrogel",
    descripcionCorta: "Batallas por equipos con pistolas de bolitas de gel.",
    descripcion:
      "Un campo con trincheras y obstáculos para jugar por equipos con marcadoras de hidrogel: adrenalina sin dolor y sin manchas.",
  },
  {
    slug: "zona-gamer",
    nombre: "Zona Gamer",
    descripcionCorta: "Juegos de pantalla con pistolas de luz y consolas.",
    descripcion: "Un salón con pantallas, consolas y pistolas de luz para jugar en grupo.",
  },
  {
    slug: "futbol",
    nombre: "Fútbol",
    descripcionCorta: "Cancha de césped sintético de 9, o tres de 6.",
    descripcion:
      "Cancha de césped sintético que se usa entera como fútbol 9 o dividida en tres canchas de fútbol 6.",
  },
  {
    slug: "voley-playa",
    nombre: "Vóley playa",
    descripcionCorta: "Cancha de arena para armar partidos.",
    descripcion: "Cancha de vóley con arena para jugar descalzos.",
  },
  {
    slug: "minigolf",
    nombre: "Minigolf",
    descripcionCorta: "Recorrido de minigolf para todas las edades.",
    descripcion: "Un recorrido de minigolf al aire libre para jugar en familia o con amigos.",
  },
  {
    slug: "quincho",
    nombre: "Quincho",
    descripcionCorta: "Quincho al aire libre para comer y festejar.",
    descripcion: "Quincho con techo de paja, mesas y parrilla para la comida y la torta.",
  },
  {
    slug: "pileta",
    nombre: "Pileta",
    descripcionCorta: "Pileta para los días de calor (temporada de verano).",
    descripcion: "Pileta al aire libre disponible en la temporada de verano.",
  },
]

export async function sembrarActividades(): Promise<void> {
  for (const [i, a] of ACTIVIDADES_INICIALES.entries()) {
    await prisma.actividad.upsert({
      where: { slug: a.slug },
      update: {},
      create: { ...a, orden: i + 1, reglas: [] },
    })
  }
}

export function listActividadesActivas(): Promise<Actividad[]> {
  return prisma.actividad.findMany({ where: { activa: true }, orderBy: { orden: "asc" } })
}

export function listTodasLasActividades(): Promise<Actividad[]> {
  return prisma.actividad.findMany({ orderBy: { orden: "asc" } })
}

export interface ActualizarActividadInput {
  nombre?: string
  descripcionCorta?: string
  descripcion?: string
  edadMinima?: number | null
  reglas?: string[]
  orden?: number
  activa?: boolean
}

export async function actualizarActividad(id: string, input: ActualizarActividadInput): Promise<Actividad> {
  const data: ActualizarActividadInput = { ...input }

  if (input.nombre !== undefined) {
    data.nombre = input.nombre.trim()
    if (!data.nombre) throw new Error("La actividad necesita un nombre")
  }
  if (input.descripcionCorta !== undefined) data.descripcionCorta = input.descripcionCorta.trim()
  if (input.descripcion !== undefined) data.descripcion = input.descripcion.trim()
  if (input.edadMinima !== undefined && input.edadMinima !== null) {
    if (!Number.isInteger(input.edadMinima) || input.edadMinima < 0 || input.edadMinima > 99) {
      throw new Error("La edad mínima tiene que ser un número entre 0 y 99")
    }
  }
  if (input.reglas !== undefined) {
    data.reglas = input.reglas.map((r) => r.trim()).filter((r) => r.length > 0)
  }

  return prisma.actividad.update({ where: { id }, data })
}
