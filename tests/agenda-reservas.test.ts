import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearEspacio, crearReserva } from "@/features/agenda/service"

let usuarioId: string
let espacioId: string
let otroEspacioId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const espacio = await crearEspacio({ nombre: "Quincho" })
  espacioId = espacio.id
  const otro = await crearEspacio({ nombre: "Cancha" })
  otroEspacioId = otro.id
})

function fecha(horas: number, dia = 15) {
  return new Date(2026, 9, dia, horas, 0, 0, 0)
}

describe("agenda/service — crearReserva", () => {
  it("crea una reserva simple", async () => {
    const reserva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan Pérez",
      usuarioCreacionId: usuarioId,
    })
    expect(reserva.id).toBeDefined()
    expect(reserva.estado).toBe("confirmada")
  })

  it("rechaza si la fecha de fin no es posterior a la de inicio", async () => {
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(19),
        clienteNombre: "Juan Pérez",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/fin/i)
  })

  it("rechaza una reserva que se superpone exactamente con otra confirmada", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(23),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("rechaza una reserva que se superpone parcialmente al inicio", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(19),
        fechaFin: fecha(21),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("rechaza una reserva que se superpone parcialmente al final", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(22),
        fechaFin: fecha(24),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("rechaza una reserva contenida adentro de otra", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(18),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(21),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("permite reservas en el mismo horario si son de espacios distintos", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    const segunda = await crearReserva({
      espacioId: otroEspacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(segunda.id).toBeDefined()
  })

  it("permite reservar el mismo horario si la reserva anterior está cancelada", async () => {
    const reserva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await prisma.reserva.update({ where: { id: reserva.id }, data: { estado: "cancelada" } })

    const segunda = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(segunda.id).toBeDefined()
  })

  it("permite reservas consecutivas que no se solapan (una termina cuando la otra empieza)", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(18),
      fechaFin: fecha(20),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    const segunda = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(22),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(segunda.id).toBeDefined()
  })

  it("bajo dos intentos simultáneos para el mismo horario, solo uno se confirma", async () => {
    const resultados = await Promise.allSettled([
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(23),
        clienteNombre: "Primero",
        usuarioCreacionId: usuarioId,
      }),
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(23),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      }),
    ])

    const cumplidas = resultados.filter((r) => r.status === "fulfilled")
    const rechazadas = resultados.filter((r) => r.status === "rejected")
    expect(cumplidas).toHaveLength(1)
    expect(rechazadas).toHaveLength(1)

    const enBaseDeDatos = await prisma.reserva.count({ where: { espacioId, estado: "confirmada" } })
    expect(enBaseDeDatos).toBe(1)
  })
})

import { listReservasPorDia, cancelarReserva } from "@/features/agenda/service"

describe("agenda/service — listado y cancelación", () => {
  it("lista las reservas confirmadas de un día, con su espacio incluido", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas).toHaveLength(1)
    expect(reservas[0].clienteNombre).toBe("Juan")
    expect(reservas[0].espacio.nombre).toBe("Quincho")
  })

  it("no lista reservas de otro día", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0, 16) })
    expect(reservas).toHaveLength(0)
  })

  it("incluye una reserva que empieza el día anterior y cruza medianoche", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 14, 22, 0, 0, 0),
      fechaFin: new Date(2026, 9, 15, 2, 0, 0, 0),
      clienteNombre: "Trasnoche",
      usuarioCreacionId: usuarioId,
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas.map((r) => r.clienteNombre)).toEqual(["Trasnoche"])
  })

  it("cancela una reserva y deja de listarse, liberando el horario", async () => {
    const reserva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const cancelada = await cancelarReserva(reserva.id)
    expect(cancelada.estado).toBe("cancelada")

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas).toHaveLength(0)

    const nueva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(nueva.id).toBeDefined()
  })
})
