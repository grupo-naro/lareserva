import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { abrirCaja } from "@/features/caja/service"
import { crearEvento, crearReserva, cancelarReserva } from "@/features/agenda/service"
import { guardarConfigCanchas } from "@/features/canchas/config"
import {
  crearAlquiler,
  registrarPagoReserva,
  estadoPago,
  getDiaCanchas,
  cancelarReservaComunDeCancha,
} from "@/features/canchas/service"

let usuarioId: string
let seisA: string
let seisB: string
let nueve: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  seisA = (await prisma.espacio.create({ data: { nombre: "6A", tipoCancha: "seis", orden: 1 } })).id
  seisB = (await prisma.espacio.create({ data: { nombre: "6B", tipoCancha: "seis", orden: 2 } })).id
  await prisma.espacio.create({ data: { nombre: "6C", tipoCancha: "seis", orden: 3 } })
  nueve = (await prisma.espacio.create({ data: { nombre: "9", tipoCancha: "nueve", orden: 4 } })).id
  await guardarConfigCanchas({
    precioSeisCentavos: 3000000,
    precioNueveCentavos: 7000000,
    senaSugeridaCentavos: 1000000,
    horaApertura: 9,
    horaCierre: 25,
  })
})

function hora(h: number, dia = 15) {
  return new Date(2026, 9, dia, h, 0, 0, 0)
}

function alquiler(espacioId: string, inicio: Date, extra: { precioCentavos?: number } = {}) {
  return crearAlquiler({
    espacioId,
    fechaInicio: inicio,
    clienteNombre: "Cliente",
    usuarioCreacionId: usuarioId,
    ...extra,
  })
}

describe("canchas/service — crearAlquiler", () => {
  it("no se puede borrar un usuario que cargó reservas", async () => {
    await alquiler(seisA, hora(19))
    await expect(prisma.usuario.delete({ where: { id: usuarioId } })).rejects.toThrow()
  })

  it("crea un alquiler web sin usuario", async () => {
    const r = await crearAlquiler({
      espacioId: seisA,
      fechaInicio: hora(19),
      clienteNombre: "Ana",
      clienteTelefono: "5491123456789",
      origen: "web",
    })
    expect(r.origen).toBe("web")
    expect(r.usuarioCreacionId).toBeNull()
    expect(r.precioCentavos).toBe(3000000)
  })

  it("un alquiler interno sin usuario se rechaza", async () => {
    await expect(
      crearAlquiler({ espacioId: seisA, fechaInicio: hora(19), clienteNombre: "Ana" })
    ).rejects.toThrow("Falta el usuario que carga el alquiler")
  })

  it("por defecto el origen es interno", async () => {
    const r = await alquiler(seisA, hora(19))
    expect(r.origen).toBe("interno")
  })

  it("en 6A toma el precio de la 6 y dura 1 hora", async () => {
    const r = await alquiler(seisA, hora(20))
    expect(r.precioCentavos).toBe(3000000)
    expect(r.fechaFin.getTime() - r.fechaInicio.getTime()).toBe(3600000)
    expect(r.tipo).toBe("alquiler_cancha")
  })

  it("en la 9 toma el precio de la 9; un precio pasado a mano lo reemplaza", async () => {
    const a = await alquiler(nueve, hora(20))
    expect(a.precioCentavos).toBe(7000000)
    const b = await alquiler(nueve, hora(21), { precioCentavos: 5000000 })
    expect(b.precioCentavos).toBe(5000000)
  })

  it("cambiar la config después no cambia el precio de un alquiler existente", async () => {
    const r = await alquiler(seisA, hora(20))
    await guardarConfigCanchas({
      precioSeisCentavos: 9999900,
      precioNueveCentavos: 7000000,
      senaSugeridaCentavos: 0,
      horaApertura: 9,
      horaCierre: 25,
    })
    const releida = await prisma.reserva.findUniqueOrThrow({ where: { id: r.id } })
    expect(releida.precioCentavos).toBe(3000000)
  })

  it("rechaza inicio a y media y espacios que no son cancha", async () => {
    await expect(alquiler(seisA, new Date(2026, 9, 15, 20, 30))).rejects.toThrow(
      "Los alquileres empiezan en hora en punto"
    )
    const quincho = await prisma.espacio.create({ data: { nombre: "Quincho" } })
    await expect(alquiler(quincho.id, hora(20))).rejects.toThrow("Ese espacio no es una cancha")
  })

  it("rechaza solapamiento con la 9", async () => {
    await alquiler(nueve, hora(20))
    await expect(alquiler(seisA, hora(20))).rejects.toThrow(/superpone/)
  })

  it("crearReserva común sobre una cancha es rechazada", async () => {
    await expect(
      crearReserva({
        espacioId: seisA,
        fechaInicio: hora(20),
        fechaFin: hora(21),
        clienteNombre: "X",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow("Los alquileres de cancha se cargan desde Canchas")
  })
})

describe("canchas/service — pagos", () => {
  it("estadoPago es pura", () => {
    expect(estadoPago(100, 0)).toBe("sin_sena")
    expect(estadoPago(100, 40)).toBe("senada")
    expect(estadoPago(100, 100)).toBe("pagada")
  })

  it("estadoPago con precio 0 (o negativo) es pagada", () => {
    expect(estadoPago(0, 0)).toBe("pagada")
    expect(estadoPago(-5, 0)).toBe("pagada")
  })

  it("seña + resto deja la reserva pagada; estadoPago pasa sin_sena → senada → pagada", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 0 })
    const r = await alquiler(seisA, hora(20))
    const dia = () => getDiaCanchas("2026-10-15").then((d) => d.reservas.find((x) => x.id === r.id)!)
    expect((await dia()).estadoPago).toBe("sin_sena")

    const pago = await registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 1000000, usuarioId })
    expect(pago.cajaTurnoId).toBeTruthy()
    const d1 = await dia()
    expect(d1.estadoPago).toBe("senada")
    expect(d1.pagadoCentavos).toBe(1000000)

    await registrarPagoReserva({ reservaId: r.id, medioPago: "transferencia", montoCentavos: 2000000, usuarioId })
    const d2 = await dia()
    expect(d2.estadoPago).toBe("pagada")
    expect(d2.pagos).toHaveLength(2)
  })

  it("rechaza pago mayor al saldo y monto no positivo", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 0 })
    const r = await alquiler(seisA, hora(20))
    await expect(
      registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 3000001, usuarioId })
    ).rejects.toThrow("El pago supera el saldo pendiente")
    await registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 2000000, usuarioId })
    await expect(
      registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 1000001, usuarioId })
    ).rejects.toThrow("El pago supera el saldo pendiente")
    await expect(
      registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 0, usuarioId })
    ).rejects.toThrow(/monto/i)
  })

  it("rechaza pago sobre reserva cancelada", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 0 })
    const r = await alquiler(seisA, hora(20))
    await cancelarReserva(r.id)
    await expect(
      registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 1000, usuarioId })
    ).rejects.toThrow("La reserva está cancelada")
  })

  it("rechaza pago sin caja abierta", async () => {
    const r = await alquiler(seisA, hora(20))
    await expect(
      registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 1000, usuarioId })
    ).rejects.toThrow("Abrí la caja antes de registrar un pago")
  })

  it("cancelar conserva los pagos", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 0 })
    const r = await alquiler(seisA, hora(20))
    await registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 1000000, usuarioId })
    await cancelarReserva(r.id)
    expect(await prisma.pagoReserva.count({ where: { reservaId: r.id } })).toBe(1)
  })
})

describe("canchas/service — getDiaCanchas", () => {
  it("alquiler a las 00:00 del 13 (cierre 25) aparece el 12 y no el 13", async () => {
    const r = await alquiler(seisA, hora(0, 13))
    const d12 = await getDiaCanchas("2026-10-12")
    const d13 = await getDiaCanchas("2026-10-13")
    expect(d12.reservas.map((x) => x.id)).toContain(r.id)
    expect(d13.reservas.map((x) => x.id)).not.toContain(r.id)
  })

  it("incluye la pata de evento sobre 6B con su evento", async () => {
    await crearEvento({
      nombre: "Torneo",
      usuarioCreacionId: usuarioId,
      patas: [{ espacioId: seisB, fechaInicio: hora(18), fechaFin: hora(20) }],
    })
    const d = await getDiaCanchas("2026-10-15")
    expect(d.canchas.map((c) => c.nombre)).toEqual(["6A", "6B", "6C", "9"])
    const pata = d.reservas.find((x) => x.espacioId === seisB)!
    expect(pata.evento?.nombre).toBe("Torneo")
    expect(pata.estadoPago).toBeNull()
  })
})

describe("canchas/service — cancelarReservaComunDeCancha", () => {
  it("cancela una reserva común sobre una cancha (heredada de Fútbol)", async () => {
    // crearReserva ya no deja cargar sobre canchas: son reservas viejas migradas.
    const r = await prisma.reserva.create({
      data: {
        espacioId: nueve,
        fechaInicio: hora(18),
        fechaFin: hora(19),
        clienteNombre: "Cumple",
        usuarioCreacionId: usuarioId,
      },
    })
    await cancelarReservaComunDeCancha(r.id)
    expect((await prisma.reserva.findUniqueOrThrow({ where: { id: r.id } })).estado).toBe("cancelada")
  })

  it("rechaza un alquiler de cancha", async () => {
    const r = await alquiler(seisA, hora(20))
    await expect(cancelarReservaComunDeCancha(r.id)).rejects.toThrow()
    expect((await prisma.reserva.findUniqueOrThrow({ where: { id: r.id } })).estado).toBe("confirmada")
  })

  it("rechaza una pata de evento", async () => {
    await crearEvento({
      nombre: "Torneo",
      usuarioCreacionId: usuarioId,
      patas: [{ espacioId: seisB, fechaInicio: hora(18), fechaFin: hora(20) }],
    })
    const pata = await prisma.reserva.findFirstOrThrow({ where: { espacioId: seisB } })
    await expect(cancelarReservaComunDeCancha(pata.id)).rejects.toThrow()
    expect((await prisma.reserva.findUniqueOrThrow({ where: { id: pata.id } })).estado).toBe("confirmada")
  })

  it("rechaza una reserva sobre un espacio que no es cancha", async () => {
    const salon = await prisma.espacio.create({ data: { nombre: "Salón", orden: 9 } })
    const r = await crearReserva({
      espacioId: salon.id,
      fechaInicio: hora(18),
      fechaFin: hora(19),
      clienteNombre: "Cumple",
      usuarioCreacionId: usuarioId,
    })
    await expect(cancelarReservaComunDeCancha(r.id)).rejects.toThrow()
    expect((await prisma.reserva.findUniqueOrThrow({ where: { id: r.id } })).estado).toBe("confirmada")
  })

  it("rechaza un id inexistente", async () => {
    await expect(cancelarReservaComunDeCancha("no-existe")).rejects.toThrow()
  })
})
