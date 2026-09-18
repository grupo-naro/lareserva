"use server"

import { auth } from "@/features/auth/auth"
import {
  crearReserva,
  cancelarReserva,
  crearEspacio,
  actualizarEspacio,
  type CrearReservaInput,
  type CrearEspacioInput,
  type ActualizarEspacioInput,
} from "./service"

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

export async function crearReservaAction(input: Omit<CrearReservaInput, "usuarioCreacionId">) {
  const usuario = await requireUsuario()
  return crearReserva({ ...input, usuarioCreacionId: usuario.id })
}

export async function cancelarReservaAction(id: string) {
  await requireUsuario()
  return cancelarReserva(id)
}

export async function crearEspacioAction(input: CrearEspacioInput) {
  await requireAdmin()
  return crearEspacio(input)
}

export async function actualizarEspacioAction(id: string, input: ActualizarEspacioInput) {
  await requireAdmin()
  return actualizarEspacio(id, input)
}
