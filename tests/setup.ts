import { beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

export async function resetDb() {
  await prisma.$transaction([
    prisma.cajaMovimiento.deleteMany(),
    prisma.cajaTurno.deleteMany(),
    prisma.pago.deleteMany(),
    prisma.comandaItem.deleteMany(),
    prisma.comanda.deleteMany(),
    prisma.movimientoStock.deleteMany(),
    prisma.recetaItem.deleteMany(),
    prisma.producto.deleteMany(),
    prisma.reserva.deleteMany(),
    prisma.evento.deleteMany(),
    prisma.espacio.deleteMany(),
    prisma.usuario.deleteMany(),
  ])
}

beforeEach(async () => {
  await resetDb()
})
