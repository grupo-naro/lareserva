"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/features/auth/auth"
import { prisma } from "@/lib/prisma"
import { cancelarReserva } from "@/features/agenda/service"
import {
  cancelarReservaComunDeCancha,
  crearAlquiler,
  registrarPagoReserva,
  type CrearAlquilerInput,
  type RegistrarPagoReservaInput,
} from "./service"
import { guardarConfigCanchas, type ConfigCanchasData } from "./config"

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

export async function crearAlquilerAction(
  input: Omit<CrearAlquilerInput, "usuarioCreacionId" | "origen">
): Promise<ActionResult<Awaited<ReturnType<typeof crearAlquiler>>>> {
  const usuario = await requireUsuario()
  try {
    const reserva = await crearAlquiler({ ...input, usuarioCreacionId: usuario.id, origen: "interno" })
    revalidatePath("/canchas")
    return { ok: true, data: reserva }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al crear el alquiler" }
  }
}

export async function registrarPagoReservaAction(
  input: Omit<RegistrarPagoReservaInput, "usuarioId">
): Promise<ActionResult<Awaited<ReturnType<typeof registrarPagoReserva>>>> {
  const usuario = await requireUsuario()
  try {
    const pago = await registrarPagoReserva({ ...input, usuarioId: usuario.id })
    revalidatePath("/canchas")
    return { ok: true, data: pago }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al registrar el pago" }
  }
}

export async function cancelarAlquilerAction(
  id: string
): Promise<ActionResult<Awaited<ReturnType<typeof cancelarReserva>>>> {
  await requireUsuario()
  try {
    const reserva = await prisma.reserva.findUnique({ where: { id }, select: { tipo: true } })
    if (!reserva || reserva.tipo !== "alquiler_cancha") {
      return { ok: false, error: "La reserva no es un alquiler de cancha" }
    }
    const cancelada = await cancelarReserva(id)
    revalidatePath("/canchas")
    return { ok: true, data: cancelada }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al cancelar el alquiler" }
  }
}

export async function cancelarReservaCanchaAction(id: string): Promise<ActionResult<null>> {
  await requireUsuario()
  try {
    await cancelarReservaComunDeCancha(id)
    revalidatePath("/canchas")
    return { ok: true, data: null }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al cancelar la reserva" }
  }
}

export async function guardarConfigCanchasAction(
  input: ConfigCanchasData
): Promise<ActionResult<ConfigCanchasData>> {
  await requireAdmin()
  try {
    const config = await guardarConfigCanchas(input)
    revalidatePath("/canchas")
    return { ok: true, data: config }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al guardar la configuración" }
  }
}
