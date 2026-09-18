"use server"

import { auth } from "@/features/auth/auth"
import { abrirCaja, registrarEgresoCaja, cerrarCaja, getCajaAbierta, getResumenTurno } from "./service"

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

export async function abrirCajaAction(input: { montoInicialCentavos: number }) {
  const usuario = await requireUsuario()
  return abrirCaja({ ...input, usuarioId: usuario.id })
}

export async function registrarEgresoCajaAction(input: {
  cajaTurnoId: string
  montoCentavos: number
  motivo: string
}) {
  const usuario = await requireUsuario()
  return registrarEgresoCaja({ ...input, usuarioId: usuario.id })
}

export async function cerrarCajaAction(input: {
  cajaTurnoId: string
  montoDeclaradoCentavos: number
}) {
  const usuario = await requireUsuario()
  return cerrarCaja({ ...input, usuarioId: usuario.id })
}

export async function getCajaAbiertaAction() {
  await requireUsuario()
  return getCajaAbierta()
}

export async function getResumenTurnoAction(cajaTurnoId: string) {
  await requireUsuario()
  return getResumenTurno(cajaTurnoId)
}
