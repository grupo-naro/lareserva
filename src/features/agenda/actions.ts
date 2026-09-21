"use server"

import { auth } from "@/features/auth/auth"
import {
  crearReserva,
  cancelarReserva,
  crearEspacio,
  actualizarEspacio,
  contarReservasFuturasDeEspacio,
  crearEvento,
  cancelarEvento,
  type CrearReservaInput,
  type CrearEspacioInput,
  type ActualizarEspacioInput,
  type CrearEventoInput,
} from "./service"

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string }

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

async function requireAdmin() {
  const usuario = await requireUsuario()
  if (usuario.rol !== "admin") throw new Error("No autorizado")
  return usuario
}

export async function crearReservaAction(
  input: Omit<CrearReservaInput, "usuarioCreacionId">
): Promise<ActionResult<Awaited<ReturnType<typeof crearReserva>>>> {
  const usuario = await requireUsuario()
  try {
    const reserva = await crearReserva({ ...input, usuarioCreacionId: usuario.id })
    return { ok: true, data: reserva }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al crear la reserva" }
  }
}

export async function cancelarReservaAction(
  id: string
): Promise<ActionResult<Awaited<ReturnType<typeof cancelarReserva>>>> {
  await requireUsuario()
  try {
    const reserva = await cancelarReserva(id)
    return { ok: true, data: reserva }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al cancelar la reserva" }
  }
}

export async function crearEspacioAction(
  input: CrearEspacioInput
): Promise<ActionResult<Awaited<ReturnType<typeof crearEspacio>>>> {
  await requireAdmin()
  try {
    const espacio = await crearEspacio(input)
    return { ok: true, data: espacio }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al crear el espacio" }
  }
}

export async function actualizarEspacioAction(
  id: string,
  input: ActualizarEspacioInput
): Promise<ActionResult<Awaited<ReturnType<typeof actualizarEspacio>>>> {
  await requireAdmin()
  try {
    const espacio = await actualizarEspacio(id, input)
    return { ok: true, data: espacio }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al guardar los cambios" }
  }
}

export async function contarReservasFuturasDeEspacioAction(espacioId: string) {
  await requireAdmin()
  return contarReservasFuturasDeEspacio(espacioId)
}

export async function crearEventoAction(
  input: Omit<CrearEventoInput, "usuarioCreacionId">
): Promise<ActionResult<Awaited<ReturnType<typeof crearEvento>>>> {
  const usuario = await requireUsuario()
  try {
    const evento = await crearEvento({ ...input, usuarioCreacionId: usuario.id })
    return { ok: true, data: evento }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al crear el evento" }
  }
}

export async function cancelarEventoAction(
  eventoId: string
): Promise<ActionResult<Awaited<ReturnType<typeof cancelarEvento>>>> {
  await requireUsuario()
  try {
    const resultado = await cancelarEvento(eventoId)
    return { ok: true, data: resultado }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al cancelar el evento" }
  }
}
