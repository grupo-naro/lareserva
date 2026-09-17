"use server"

import { auth } from "@/features/auth/auth"
import { registrarEntradaStock, registrarAjusteStock } from "./service"

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

export async function registrarEntradaStockAction(input: {
  productoId: string
  cantidad: number
  motivo?: string
}) {
  const usuario = await requireUsuario()
  return registrarEntradaStock({ ...input, usuarioId: usuario.id })
}

export async function registrarAjusteStockAction(input: {
  productoId: string
  cantidad: number
  motivo: string
}) {
  const usuario = await requireUsuario()
  return registrarAjusteStock({ ...input, usuarioId: usuario.id })
}
