import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { abrirCaja } from "@/features/caja/service"
import { crearReserva, cancelarReserva } from "@/features/agenda/service"
import { guardarConfigCanchas } from "@/features/canchas/config"
import { crearAlquiler, registrarPagoReserva } from "@/features/canchas/service"
import {
  getFacturacionCanchasPorMes,
  getHorariosMasUsados,
  getAlquileresPorCancha,
  getCancelacionesCanchas,
} from "@/features/canchas/estadisticas"

let usuarioId: string
let seisA: string
let seisB: string
let nueve: string

const rango = { desde: new Date(2026, 0, 1), hasta: new Date(2026, 11, 31, 23, 59, 59) }

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  seisA = (await prisma.espacio.create({ data: { nombre: "6A", tipoCancha: "seis", orden: 1 } })).id
  seisB = (await prisma.espacio.create({ data: { nombre: "6B", tipoCancha: "seis", orden: 2 } })).id
  nueve = (await prisma.espacio.create({ data: { nombre: "9", tipoCancha: "nueve", orden: 4 } })).id
  await guardarConfigCanchas({
    precioSeisCentavos: 3000000,
    precioNueveCentavos: 7000000,
    senaSugeridaCentavos: 1000000,
    horaApertura: 9,
    horaCierre: 25,
  })
})

function hora(h: number, dia = 15, mes = 9) {
  return new Date(2026, mes, dia, h, 0, 0, 0)
}

function alquiler(espacioId: string, inicio: Date) {
  return crearAlquiler({ espacioId, fechaInicio: inicio, clienteNombre: "Cliente", usuarioCreacionId: usuarioId })
}

describe("canchas/estadisticas", () => {
  it("facturación por mes suma pagos por fecha de pago, incluida la seña de una cancelada", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 0 })
    const a = await alquiler(seisA, hora(20))
    const b = await alquiler(seisB, hora(21))
    const p1 = await registrarPagoReserva({ reservaId: a.id, medioPago: "efectivo", montoCentavos: 1000000, usuarioId })
    const p2 = await registrarPagoReserva({ reservaId: b.id, medioPago: "efectivo", montoCentavos: 1000000, usuarioId })
    const p3 = await registrarPagoReserva({ reservaId: b.id, medioPago: "transferencia", montoCentavos: 500000, usuarioId })
    await cancelarReserva(b.id)
    await prisma.pagoReserva.update({ where: { id: p1.id }, data: { fecha: new Date(2026, 8, 10, 12) } })
    await prisma.pagoReserva.update({ where: { id: p2.id }, data: { fecha: new Date(2026, 9, 5, 12) } })
    await prisma.pagoReserva.update({ where: { id: p3.id }, data: { fecha: new Date(2026, 9, 20, 12) } })

    const r = await getFacturacionCanchasPorMes(rango)
    expect(r).toEqual([
      { mes: "2026-09", totalCentavos: 1000000 },
      { mes: "2026-10", totalCentavos: 1500000 },
    ])
  })

  it("horarios más usados ignora canceladas y eventos", async () => {
    await alquiler(seisA, hora(20))
    await alquiler(seisB, hora(20))
    await alquiler(seisA, hora(21))
    const cancelada = await alquiler(seisB, hora(22))
    await cancelarReserva(cancelada.id)
    const otro = await prisma.espacio.create({ data: { nombre: "Quincho" } })
    await crearReserva({
      espacioId: otro.id,
      fechaInicio: hora(18),
      fechaFin: hora(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const r = await getHorariosMasUsados(rango)
    expect(r).toEqual([
      { hora: 20, cantidad: 2 },
      { hora: 21, cantidad: 1 },
    ])
  })

  it("alquileres por cancha cuenta la 9 aparte", async () => {
    await alquiler(seisA, hora(20))
    await alquiler(seisA, hora(21))
    await alquiler(nueve, hora(20, 16))
    const c = await alquiler(seisB, hora(20, 17))
    await cancelarReserva(c.id)

    const r = await getAlquileresPorCancha(rango)
    expect(r).toEqual([
      { espacioId: seisA, nombre: "6A", cantidad: 2 },
      { espacioId: nueve, nombre: "9", cantidad: 1 },
    ])
  })

  it("cancelaciones cuenta solo alquileres", async () => {
    await alquiler(seisA, hora(20))
    const c = await alquiler(seisB, hora(20))
    await cancelarReserva(c.id)
    const otro = await prisma.espacio.create({ data: { nombre: "Quincho" } })
    const x = await crearReserva({
      espacioId: otro.id,
      fechaInicio: hora(18),
      fechaFin: hora(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })
    await cancelarReserva(x.id)

    expect(await getCancelacionesCanchas(rango)).toEqual({ confirmadas: 1, canceladas: 1 })
  })
})
