"use server"

import { auth } from "@/features/auth/auth"
import {
  crearProducto,
  actualizarProducto,
  type CrearProductoInput,
  type ActualizarProductoInput,
} from "./service"

async function requireAdmin() {
  const session = await auth()
  if (!session?.user || session.user.rol !== "admin") {
    throw new Error("No autorizado")
  }
  return session.user
}

export async function crearProductoAction(input: CrearProductoInput) {
  await requireAdmin()
  return crearProducto(input)
}

export async function actualizarProductoAction(
  id: string,
  input: ActualizarProductoInput
) {
  await requireAdmin()
  return actualizarProducto(id, input)
}
