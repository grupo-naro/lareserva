"use server"

import { auth } from "@/features/auth/auth"
import type { MedioPago } from "@prisma/client"
import {
  crearVentaDirecta,
  abrirComanda,
  agregarItemComanda,
  cancelarItemComanda,
  cerrarComanda,
  listComandasAbiertas,
} from "./service"

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

export async function crearVentaDirectaAction(input: {
  items: { productoId: string; cantidad: number }[]
  pagos: { medioPago: MedioPago; montoCentavos: number }[]
}) {
  const usuario = await requireUsuario()
  return crearVentaDirecta({ ...input, usuarioId: usuario.id })
}

export async function abrirComandaAction(input: { referencia: string }) {
  const usuario = await requireUsuario()
  return abrirComanda({ ...input, usuarioId: usuario.id })
}

export async function agregarItemComandaAction(input: {
  comandaId: string
  productoId: string
  cantidad: number
}) {
  const usuario = await requireUsuario()
  return agregarItemComanda({ ...input, usuarioId: usuario.id })
}

export async function cancelarItemComandaAction(input: { comandaId: string; itemId: string }) {
  const usuario = await requireUsuario()
  return cancelarItemComanda({ ...input, usuarioId: usuario.id })
}

export async function cerrarComandaAction(input: {
  comandaId: string
  pagos: { medioPago: MedioPago; montoCentavos: number }[]
}) {
  await requireUsuario()
  return cerrarComanda(input)
}

export async function listComandasAbiertasAction() {
  await requireUsuario()
  return listComandasAbiertas()
}
