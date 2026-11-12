import { prisma } from "@/lib/prisma"
import { Prisma, type Actividad, type Pack, type PackItem } from "@prisma/client"
import { slugify } from "./slug"
import { esFotoPortadaValida } from "./fotos"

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

// ── Packs ──────────────────────────────────────────────────────────────

export interface PackItemInput {
  actividadId: string
  horas: number | null
  etiqueta: string | null
}

export interface PackInput {
  nombre: string
  slug?: string
  descripcion: string
  detalles: string[]
  fotoPortada: string
  activo: boolean
  orden: number
  items: PackItemInput[]
}

export type PackConItems = Pack & { items: (PackItem & { actividad: Actividad })[] }

const INCLUDE_ITEMS = {
  items: { include: { actividad: true }, orderBy: { orden: "asc" } },
} satisfies Prisma.PackInclude

function normalizarPack(input: PackInput) {
  const nombre = input.nombre.trim()
  if (!nombre) throw new Error("El pack necesita un nombre")
  const slug = slugify(input.slug?.trim() || nombre)
  if (!slug) throw new Error("El link del pack no puede quedar vacío")
  if (!esFotoPortadaValida(input.fotoPortada)) {
    throw new Error("Elegí una foto de portada válida")
  }
  if (input.items.length === 0) throw new Error("El pack tiene que incluir al menos una actividad")
  const items = input.items.map((item, i) => {
    if (item.horas !== null && (item.horas <= 0 || !Number.isInteger(item.horas * 2))) {
      throw new Error("Las horas van de a media hora")
    }
    const etiqueta = item.etiqueta?.trim() || null
    return { actividadId: item.actividadId, horas: item.horas, etiqueta, orden: i }
  })
  return {
    nombre,
    slug,
    descripcion: input.descripcion.trim(),
    detalles: input.detalles.map((d) => d.trim()).filter((d) => d.length > 0),
    fotoPortada: input.fotoPortada,
    activo: input.activo,
    orden: input.orden,
    items,
  }
}

function errorSlugRepetido(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new Error("Ya hay un pack con ese link")
  }
  throw e
}

export async function crearPack(input: PackInput): Promise<Pack> {
  const { items, ...datos } = normalizarPack(input)
  try {
    return await prisma.pack.create({ data: { ...datos, items: { create: items } } })
  } catch (e) {
    errorSlugRepetido(e)
  }
}

export async function actualizarPack(id: string, input: PackInput): Promise<Pack> {
  const { items, ...datos } = normalizarPack(input)
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.packItem.deleteMany({ where: { packId: id } })
      return tx.pack.update({ where: { id }, data: { ...datos, items: { create: items } } })
    })
  } catch (e) {
    errorSlugRepetido(e)
  }
}

export function listPacksActivos(): Promise<PackConItems[]> {
  return prisma.pack.findMany({ where: { activo: true }, orderBy: { orden: "asc" }, include: INCLUDE_ITEMS })
}

export function listTodosLosPacks(): Promise<PackConItems[]> {
  return prisma.pack.findMany({ orderBy: { orden: "asc" }, include: INCLUDE_ITEMS })
}

export function getPackPorId(id: string): Promise<PackConItems | null> {
  return prisma.pack.findUnique({ where: { id }, include: INCLUDE_ITEMS })
}

export function getPackActivoPorSlug(slug: string): Promise<PackConItems | null> {
  return prisma.pack.findFirst({ where: { slug, activo: true }, include: INCLUDE_ITEMS })
}

function formatearHoras(horas: number): string {
  return `${String(horas).replace(".", ",")} h`
}

export interface DetallePack {
  incluye: { nombre: string; duracion: string | null }[]
  reglas: { actividad: string; edadMinima: number | null; reglas: string[] }[]
}

export function armarDetallePack(pack: PackConItems): DetallePack {
  const incluye = pack.items.map((item) => {
    const partes = [item.horas !== null ? formatearHoras(item.horas) : null, item.etiqueta].filter(
      (p): p is string => !!p
    )
    return { nombre: item.actividad.nombre, duracion: partes.length ? partes.join(" · ") : null }
  })

  const vistas = new Set<string>()
  const reglas: DetallePack["reglas"] = []
  for (const { actividad } of pack.items) {
    if (vistas.has(actividad.id)) continue
    vistas.add(actividad.id)
    if (actividad.edadMinima === null && actividad.reglas.length === 0) continue
    reglas.push({ actividad: actividad.nombre, edadMinima: actividad.edadMinima, reglas: actividad.reglas })
  }
  return { incluye, reglas }
}
