import { prisma } from "@/lib/prisma"
import type { MensajeBot, TipoMensajeBot } from "@prisma/client"
import { normalizarNumeroAR } from "./numeros"

const ID = "unica"

export interface ConfigBotData {
  activo: boolean
  modoPrueba: boolean
  whatsappEncargado: string | null
  horasSilencio: number
  numerosPrueba: string[]
  numerosExcluidos: string[]
}

const DEFAULTS: ConfigBotData = {
  activo: false,
  modoPrueba: true,
  whatsappEncargado: null,
  horasSilencio: 12,
  numerosPrueba: [],
  numerosExcluidos: [],
}

export async function getConfigBot(): Promise<ConfigBotData> {
  const fila = await prisma.configBot.findUnique({ where: { id: ID } })
  if (!fila) return { ...DEFAULTS, numerosPrueba: [], numerosExcluidos: [] }
  return {
    activo: fila.activo,
    modoPrueba: fila.modoPrueba,
    whatsappEncargado: fila.whatsappEncargado,
    horasSilencio: fila.horasSilencio,
    numerosPrueba: fila.numerosPrueba,
    numerosExcluidos: fila.numerosExcluidos,
  }
}

function normalizarOError(entrada: string): string {
  const n = normalizarNumeroAR(entrada)
  if (!n) throw new Error(`Número inválido: ${entrada}`)
  return n
}

function normalizarLista(lista: string[]): string[] {
  const vistos = new Set<string>()
  for (const entrada of lista) {
    if (!entrada.trim()) continue
    vistos.add(normalizarOError(entrada))
  }
  return [...vistos]
}

export async function guardarConfigBot(input: ConfigBotData): Promise<ConfigBotData> {
  if (!Number.isInteger(input.horasSilencio) || input.horasSilencio < 1 || input.horasSilencio > 168) {
    throw new Error("Las horas de silencio van de 1 a 168")
  }
  const data: ConfigBotData = {
    activo: input.activo,
    modoPrueba: input.modoPrueba,
    whatsappEncargado: input.whatsappEncargado?.trim() ? normalizarOError(input.whatsappEncargado) : null,
    horasSilencio: input.horasSilencio,
    numerosPrueba: normalizarLista(input.numerosPrueba),
    numerosExcluidos: normalizarLista(input.numerosExcluidos),
  }
  // Sin encargado, el bot le diría al cliente "en unos minutos te responden"
  // y nadie recibiría el informe.
  if (data.activo && !data.whatsappEncargado) {
    throw new Error("Cargá el WhatsApp del encargado antes de activar el bot")
  }
  await prisma.configBot.upsert({ where: { id: ID }, update: data, create: { id: ID, ...data } })
  return data
}

export function listMensajesBot(): Promise<MensajeBot[]> {
  return prisma.mensajeBot.findMany({ orderBy: [{ tipo: "asc" }, { orden: "asc" }] })
}

function validarTexto(texto: string): string {
  const t = texto.trim()
  if (!t) throw new Error("El mensaje no puede estar vacío")
  return t
}

export async function crearMensajeBot(input: {
  tipo: TipoMensajeBot
  titulo: string
  texto: string
  activo?: boolean
}): Promise<MensajeBot> {
  const texto = validarTexto(input.texto)
  const ultimo = await prisma.mensajeBot.findFirst({ where: { tipo: input.tipo }, orderBy: { orden: "desc" } })
  return prisma.mensajeBot.create({
    data: {
      tipo: input.tipo,
      titulo: input.titulo.trim() || "Sin título",
      texto,
      activo: input.activo ?? true,
      orden: (ultimo?.orden ?? 0) + 1,
    },
  })
}

export async function actualizarMensajeBot(
  id: string,
  input: Partial<{ titulo: string; texto: string; activo: boolean }>
): Promise<MensajeBot> {
  const data: Partial<{ titulo: string; texto: string; activo: boolean }> = {}
  if (input.titulo !== undefined) data.titulo = input.titulo.trim() || "Sin título"
  if (input.texto !== undefined) data.texto = validarTexto(input.texto)
  if (input.activo !== undefined) data.activo = input.activo
  return prisma.mensajeBot.update({ where: { id }, data })
}

export async function borrarMensajeBot(id: string): Promise<void> {
  const mensaje = await prisma.mensajeBot.findUniqueOrThrow({ where: { id } })
  if (mensaje.tipo !== "presentacion") throw new Error("Este mensaje no se puede borrar")
  await prisma.mensajeBot.delete({ where: { id } })
}

export async function reordenarPresentacion(ids: string[]): Promise<void> {
  await prisma.$transaction(
    ids.map((id, i) => prisma.mensajeBot.update({ where: { id, tipo: "presentacion" }, data: { orden: i + 1 } }))
  )
}
