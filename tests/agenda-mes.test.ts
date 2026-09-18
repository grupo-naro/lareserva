import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearEspacio, crearReserva, contarReservasPorDiaEnMes } from "@/features/agenda/service"

let usuarioId: string
let espacioId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const espacio = await crearEspacio({ nombre: "Quincho" })
  espacioId = espacio.id
})

describe("agenda/service — contarReservasPorDiaEnMes", () => {
  it("cuenta reservas por día dentro del mes pedido", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 5, 20, 0),
      fechaFin: new Date(2026, 9, 5, 23, 0),
      clienteNombre: "Uno",
      usuarioCreacionId: usuarioId,
    })
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 5, 10, 0),
      fechaFin: new Date(2026, 9, 5, 12, 0),
      clienteNombre: "Dos",
      usuarioCreacionId: usuarioId,
    })
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 20, 10, 0),
      fechaFin: new Date(2026, 9, 20, 12, 0),
      clienteNombre: "Tres",
      usuarioCreacionId: usuarioId,
    })

    const conteo = await contarReservasPorDiaEnMes({ anio: 2026, mes: 10 })
    expect(conteo.get("2026-10-05")).toBe(2)
    expect(conteo.get("2026-10-20")).toBe(1)
    expect(conteo.get("2026-10-06")).toBeUndefined()
  })

  it("no cuenta reservas de otro mes", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 10, 3, 10, 0),
      fechaFin: new Date(2026, 10, 3, 12, 0),
      clienteNombre: "Noviembre",
      usuarioCreacionId: usuarioId,
    })

    const conteo = await contarReservasPorDiaEnMes({ anio: 2026, mes: 10 })
    expect(conteo.size).toBe(0)
  })
})
