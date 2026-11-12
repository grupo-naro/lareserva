import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

let usuarioId: string
let espacioId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Admin", email: "admin@test.com", passwordHash: "x", rol: "admin" },
  })
  usuarioId = usuario.id
  const espacio = await prisma.espacio.create({
    data: { nombre: "Cancha 9", tipoCancha: "nueve" },
  })
  espacioId = espacio.id
})

describe("esquema de canchas", () => {
  it("una reserva nueva es tipo comun sin precio por defecto", async () => {
    const r = await prisma.reserva.create({
      data: {
        espacioId,
        fechaInicio: new Date("2026-12-01T20:00:00Z"),
        fechaFin: new Date("2026-12-01T21:00:00Z"),
        clienteNombre: "Juan",
        usuarioCreacionId: usuarioId,
      },
    })
    expect(r.tipo).toBe("comun")
    expect(r.precioCentavos).toBeNull()
  })

  it("un PagoReserva se vincula a reserva y caja turno", async () => {
    const reserva = await prisma.reserva.create({
      data: {
        espacioId,
        fechaInicio: new Date("2026-12-01T20:00:00Z"),
        fechaFin: new Date("2026-12-01T21:00:00Z"),
        clienteNombre: "Juan",
        tipo: "alquiler_cancha",
        precioCentavos: 1000000,
        usuarioCreacionId: usuarioId,
      },
    })
    const turno = await prisma.cajaTurno.create({
      data: { usuarioAperturaId: usuarioId, montoInicialCentavos: 0 },
    })
    const pago = await prisma.pagoReserva.create({
      data: {
        reservaId: reserva.id,
        medioPago: "efectivo",
        montoCentavos: 300000,
        usuarioId,
        cajaTurnoId: turno.id,
      },
      include: { reserva: true, cajaTurno: true },
    })
    expect(pago.reserva.id).toBe(reserva.id)
    expect(pago.cajaTurno.id).toBe(turno.id)
    const conPagos = await prisma.reserva.findUnique({
      where: { id: reserva.id },
      include: { pagos: true },
    })
    expect(conPagos?.pagos).toHaveLength(1)
  })
})
