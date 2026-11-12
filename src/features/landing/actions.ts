"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/features/auth/auth"
import {
  actualizarActividad,
  actualizarPack,
  crearPack,
  getPackPorId,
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
function revalidarWebPublica(...slugs: string[]) {
  revalidatePath("/")
  revalidatePath("/sitemap.xml")
  for (const slug of slugs) revalidatePath(`/packs/${slug}`)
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
    // Las reglas de una actividad aparecen en todas las páginas de pack.
    revalidarWebPublica()
    revalidatePath("/packs/[slug]", "page")
    return { ok: true, data: { id: actividad.id } }
  } catch (e) {
    return { ok: false, error: mensaje(e, "Error al guardar la actividad") }
  }
}

export async function crearPackAction(input: PackInput): Promise<ActionResult<{ id: string; slug: string }>> {
  await requireAdmin()
  try {
    const pack = await crearPack(input)
    revalidarWebPublica(pack.slug)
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
    const anterior = await getPackPorId(id)
    const pack = await actualizarPack(id, input)
    revalidarWebPublica(pack.slug, ...(anterior && anterior.slug !== pack.slug ? [anterior.slug] : []))
    return { ok: true, data: { id: pack.id, slug: pack.slug } }
  } catch (e) {
    return { ok: false, error: mensaje(e, "Error al guardar el pack") }
  }
}
