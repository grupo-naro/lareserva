import { prisma } from "@/lib/prisma"
import type { Prisma } from "@prisma/client"

interface AbrirCajaInput {
  usuarioId: string
  montoInicialCentavos: number
}

export async function abrirCaja(input: AbrirCajaInput) {
  return prisma.$transaction(
    async (tx) => {
      const abierta = await tx.cajaTurno.findFirst({ where: { estado: "abierta" } })
      if (abierta) {
        throw new Error("Ya hay una caja abierta. Cerrala antes de abrir una nueva.")
      }
      return tx.cajaTurno.create({
        data: {
          usuarioAperturaId: input.usuarioId,
          montoInicialCentavos: input.montoInicialCentavos,
        },
      })
    },
    { isolationLevel: "Serializable" }
  )
}

export function getCajaAbierta() {
  return prisma.cajaTurno.findFirst({ where: { estado: "abierta" } })
}

interface RegistrarEgresoInput {
  cajaTurnoId: string
  montoCentavos: number
  motivo: string
  usuarioId: string
}

export async function registrarEgresoCaja(input: RegistrarEgresoInput) {
  const turno = await prisma.cajaTurno.findUniqueOrThrow({ where: { id: input.cajaTurnoId } })
  if (turno.estado !== "abierta") {
    throw new Error("La caja no está abierta")
  }
  if (input.montoCentavos <= 0) {
    throw new Error("El monto del egreso debe ser positivo")
  }
  return prisma.cajaMovimiento.create({
    data: {
      cajaTurnoId: input.cajaTurnoId,
      tipo: "egreso",
      montoCentavos: input.montoCentavos,
      motivo: input.motivo,
      usuarioId: input.usuarioId,
    },
  })
}

interface ResumenTurno {
  montoInicialCentavos: number
  ventasEfectivoCentavos: number
  ventasTransferenciaCentavos: number
  egresosCentavos: number
  efectivoEsperadoCentavos: number
}

async function calcularResumenTurno(
  tx: Prisma.TransactionClient | typeof prisma,
  cajaTurnoId: string
): Promise<ResumenTurno> {
  const turno = await tx.cajaTurno.findUniqueOrThrow({ where: { id: cajaTurnoId } })

  const [pagosEfectivo, pagosTransferencia, egresos] = await Promise.all([
    tx.pago.aggregate({
      where: { medioPago: "efectivo", fecha: { gte: turno.fechaApertura }, comanda: { estado: "cobrada" } },
      _sum: { montoCentavos: true },
    }),
    tx.pago.aggregate({
      where: { medioPago: "transferencia", fecha: { gte: turno.fechaApertura }, comanda: { estado: "cobrada" } },
      _sum: { montoCentavos: true },
    }),
    tx.cajaMovimiento.aggregate({
      where: { cajaTurnoId, tipo: "egreso" },
      _sum: { montoCentavos: true },
    }),
  ])

  const ventasEfectivoCentavos = pagosEfectivo._sum.montoCentavos ?? 0
  const egresosCentavos = egresos._sum.montoCentavos ?? 0

  return {
    montoInicialCentavos: turno.montoInicialCentavos,
    ventasEfectivoCentavos,
    ventasTransferenciaCentavos: pagosTransferencia._sum.montoCentavos ?? 0,
    egresosCentavos,
    efectivoEsperadoCentavos: turno.montoInicialCentavos + ventasEfectivoCentavos - egresosCentavos,
  }
}

export function getResumenTurno(cajaTurnoId: string) {
  return calcularResumenTurno(prisma, cajaTurnoId)
}

interface CerrarCajaInput {
  cajaTurnoId: string
  montoDeclaradoCentavos: number
  usuarioId: string
}

export async function cerrarCaja(input: CerrarCajaInput) {
  return prisma.$transaction(
    async (tx) => {
      const turno = await tx.cajaTurno.findUniqueOrThrow({ where: { id: input.cajaTurnoId } })
      if (turno.estado !== "abierta") {
        throw new Error("La caja no está abierta")
      }

      const { efectivoEsperadoCentavos } = await calcularResumenTurno(tx, input.cajaTurnoId)

      const cerrado = await tx.cajaTurno.update({
        where: { id: input.cajaTurnoId },
        data: {
          estado: "cerrada",
          usuarioCierreId: input.usuarioId,
          montoDeclaradoCentavos: input.montoDeclaradoCentavos,
          fechaCierre: new Date(),
        },
      })

      return {
        ...cerrado,
        efectivoEsperadoCentavos,
        diferenciaCentavos: input.montoDeclaradoCentavos - efectivoEsperadoCentavos,
      }
    },
    { isolationLevel: "Serializable" }
  )
}
