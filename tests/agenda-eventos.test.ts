import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearEspacio, crearReserva, crearEvento, cancelarEvento, listReservasPorDia } from "@/features/agenda/service"

let usuarioId: string
let espacioAId: string
let espacioBId: string
let espacioCId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  espacioAId = (await crearEspacio({ nombre: "Zona GM" })).id
  espacioBId = (await crearEspacio({ nombre: "Pinball" })).id
  espacioCId = (await crearEspacio({ nombre: "Fútbol" })).id
})

function fecha(horas: number, dia = 15) {
  return new Date(2026, 9, dia, horas, 0, 0, 0)
}

describe("agenda/service — crearEvento", () => {
  it("crea una reserva por pata, todas con el mismo eventoId y el nombre del evento", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      usuarioCreacionId: usuarioId,
      patas: [
        { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
        { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
        { espacioId: espacioCId, fechaInicio: fecha(18), fechaFin: fecha(19) },
      ],
    })

    expect(evento.reservas).toHaveLength(3)
    for (const reserva of evento.reservas) {
      expect(reserva.eventoId).toBe(evento.id)
      expect(reserva.clienteNombre).toBe("Cumpleaños de Martín")
      expect(reserva.estado).toBe("confirmada")
    }
  })

  it("copia teléfono y notas del evento a cada pata", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      clienteTelefono: "1122334455",
      notas: "Cumple de 10 años",
      usuarioCreacionId: usuarioId,
      patas: [{ espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) }],
    })

    expect(evento.reservas[0].clienteTelefono).toBe("1122334455")
    expect(evento.reservas[0].notas).toBe("Cumple de 10 años")
  })

  it("rechaza el evento completo si una pata se superpone con una reserva existente, sin crear ninguna", async () => {
    await crearReserva({
      espacioId: espacioBId,
      fechaInicio: fecha(17),
      fechaFin: fecha(18),
      clienteNombre: "Otra reserva",
      usuarioCreacionId: usuarioId,
    })

    await expect(
      crearEvento({
        nombre: "Cumpleaños de Martín",
        usuarioCreacionId: usuarioId,
        patas: [
          { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
          { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
        ],
      })
    ).rejects.toThrow(/se superpone/i)

    const reservas = await prisma.reserva.findMany({ where: { clienteNombre: "Cumpleaños de Martín" } })
    expect(reservas).toHaveLength(0)
    const eventos = await prisma.evento.findMany({ where: { nombre: "Cumpleaños de Martín" } })
    expect(eventos).toHaveLength(0)
  })

  it("rechaza un evento sin patas", async () => {
    await expect(
      crearEvento({ nombre: "Vacío", usuarioCreacionId: usuarioId, patas: [] })
    ).rejects.toThrow(/al menos/i)
  })

  it("rechaza una pata cuya fecha de fin no es posterior a la de inicio", async () => {
    await expect(
      crearEvento({
        nombre: "Cumpleaños de Martín",
        usuarioCreacionId: usuarioId,
        patas: [{ espacioId: espacioAId, fechaInicio: fecha(17), fechaFin: fecha(16) }],
      })
    ).rejects.toThrow(/fin/i)
  })

  it("permite dos patas del mismo evento en el mismo espacio si no se superponen entre sí", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      usuarioCreacionId: usuarioId,
      patas: [
        { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
        { espacioId: espacioAId, fechaInicio: fecha(17), fechaFin: fecha(18) },
      ],
    })

    expect(evento.reservas).toHaveLength(2)
    expect(evento.reservas.every((r) => r.espacioId === espacioAId)).toBe(true)
    expect(evento.reservas.every((r) => r.eventoId === evento.id)).toBe(true)
  })
})

describe("agenda/service — cancelarEvento", () => {
  it("cancela todas las patas confirmadas y libera los horarios", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      usuarioCreacionId: usuarioId,
      patas: [
        { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
        { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
      ],
    })

    const resultado = await cancelarEvento(evento.id)
    expect(resultado.count).toBe(2)

    const reservas = await prisma.reserva.findMany({ where: { eventoId: evento.id } })
    expect(reservas.every((r) => r.estado === "cancelada")).toBe(true)

    const nueva = await crearReserva({
      espacioId: espacioAId,
      fechaInicio: fecha(16),
      fechaFin: fecha(17),
      clienteNombre: "Nuevo",
      usuarioCreacionId: usuarioId,
    })
    expect(nueva.id).toBeDefined()
  })
})

describe("agenda/service — listReservasPorDia incluye el evento", () => {
  it("cada pata trae las reservas hermanas de su evento", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      usuarioCreacionId: usuarioId,
      patas: [
        { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
        { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
      ],
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    const pataA = reservas.find((r) => r.espacioId === espacioAId)
    expect(pataA?.evento?.id).toBe(evento.id)
    expect(pataA?.evento?.reservas).toHaveLength(2)
  })

  it("una reserva suelta no trae evento", async () => {
    await crearReserva({
      espacioId: espacioAId,
      fechaInicio: fecha(16),
      fechaFin: fecha(17),
      clienteNombre: "Suelto",
      usuarioCreacionId: usuarioId,
    })
    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas[0].evento).toBeNull()
  })
})
