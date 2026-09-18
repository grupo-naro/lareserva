"use server"

import { auth } from "@/features/auth/auth"
import {
  crearUsuario,
  actualizarUsuario,
  type CrearUsuarioInput,
  type ActualizarUsuarioInput,
} from "./service"

async function requireAdmin() {
  const session = await auth()
  if (!session?.user || session.user.rol !== "admin") {
    throw new Error("No autorizado")
  }
  return session.user
}

export async function crearUsuarioAction(input: CrearUsuarioInput) {
  await requireAdmin()
  return crearUsuario(input)
}

export async function actualizarUsuarioAction(id: string, input: ActualizarUsuarioInput) {
  await requireAdmin()
  return actualizarUsuario(id, input)
}
