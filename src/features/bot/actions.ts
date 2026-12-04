"use server"

import { revalidatePath } from "next/cache"
import type { TipoMensajeBot } from "@prisma/client"
import { auth } from "@/features/auth/auth"
import {
  actualizarMensajeBot,
  borrarMensajeBot,
  crearMensajeBot,
  guardarConfigBot,
  reordenarPresentacion,
  type ConfigBotData,
} from "./service"

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

async function requireAdmin() {
  const session = await auth()
  if (!session?.user || session.user.rol !== "admin") throw new Error("No autorizado")
  return session.user
}

async function ejecutar<T>(fn: () => Promise<T>, fallback: string): Promise<ActionResult<T>> {
  await requireAdmin()
  try {
    const data = await fn()
    revalidatePath("/admin/bot")
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : fallback }
  }
}

export async function crearMensajeBotAction(input: { tipo: TipoMensajeBot; titulo: string; texto: string }) {
  return ejecutar(async () => (await crearMensajeBot(input)).id, "Error al crear el mensaje")
}

export async function actualizarMensajeBotAction(
  id: string,
  input: Partial<{ titulo: string; texto: string; activo: boolean }>
) {
  return ejecutar(async () => (await actualizarMensajeBot(id, input)).id, "Error al guardar el mensaje")
}

export async function borrarMensajeBotAction(id: string) {
  return ejecutar(() => borrarMensajeBot(id), "Error al borrar el mensaje")
}

export async function reordenarPresentacionAction(ids: string[]) {
  return ejecutar(() => reordenarPresentacion(ids), "Error al reordenar")
}

export async function guardarConfigBotAction(input: ConfigBotData) {
  return ejecutar(() => guardarConfigBot(input), "Error al guardar la configuración")
}
