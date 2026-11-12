"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/features/auth/auth"
import {
  actualizarActividad,
  actualizarPack,
  crearPack,
  type ActualizarActividadInput,
  type PackInput,
} from "./service"

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

async function requireAdmin() {
  const session = await auth()
  if (!session?.user || session.user.rol !== "admin") throw new Error("No autorizado")
  return session.user
}

// Las páginas públicas son estáticas: se regeneran cuando el dueño guarda.
// Se revalidan TODAS las páginas de pack (no solo la editada): cada una
// lista "Otros packs" y muestra las reglas de las actividades, así que un
// cambio en cualquier pack o actividad las afecta a todas.
function revalidarWebPublica() {
  revalidatePath("/")
  revalidatePath("/sitemap.xml")
  revalidatePath("/packs/[slug]", "page")
}

function mensaje(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback
}

export async function actualizarActividadAction(
  id: string,
  input: ActualizarActividadInput
): Promise<ActionResult<{ id: string }>> {
  await requireAdmin()
  try {
    const actividad = await actualizarActividad(id, input)
    revalidarWebPublica()
    return { ok: true, data: { id: actividad.id } }
  } catch (e) {
    return { ok: false, error: mensaje(e, "Error al guardar la actividad") }
  }
}

export async function crearPackAction(input: PackInput): Promise<ActionResult<{ id: string; slug: string }>> {
  await requireAdmin()
  try {
    const pack = await crearPack(input)
    revalidarWebPublica()
    return { ok: true, data: { id: pack.id, slug: pack.slug } }
  } catch (e) {
    return { ok: false, error: mensaje(e, "Error al crear el pack") }
  }
}

export async function actualizarPackAction(
  id: string,
  input: PackInput
): Promise<ActionResult<{ id: string; slug: string }>> {
  await requireAdmin()
  try {
    const pack = await actualizarPack(id, input)
    revalidarWebPublica()
    return { ok: true, data: { id: pack.id, slug: pack.slug } }
  } catch (e) {
    return { ok: false, error: mensaje(e, "Error al guardar el pack") }
  }
}
