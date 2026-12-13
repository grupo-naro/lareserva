import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { guardarConfigCanchas } from "@/features/canchas/config"
import { crearAlquiler } from "@/features/canchas/service"
import { diasReservables, horariosLibres, type CanchaDisponible } from "@/features/canchas/disponibilidad"

let usuarioId: string
let seisA: string
let seisB: string
let seisC: string
let nueve: string

const AHORA = new Date(2026, 9, 14, 12)

beforeEach(async () => {
  usuarioId = (
    await prisma.usuario.create({
      data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
    })
  ).id
  seisA = (await prisma.espacio.create({ data: { nombre: "6A", tipoCancha: "seis", orden: 1 } })).id
  seisB = (await prisma.espacio.create({ data: { nombre: "6B", tipoCancha: "seis", orden: 2 } })).id
  seisC = (await prisma.espacio.create({ data: { nombre: "6C", tipoCancha: "seis", orden: 3 } })).id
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

function alquiler(espacioId: string, inicio: Date) {
  return crearAlquiler({ espacioId, fechaInicio: inicio, clienteNombre: "Cliente", usuarioCreacionId: usuarioId })
}

function etiquetas(canchas: CanchaDisponible[], id: string) {
  return canchas.find((c) => c.id === id)!.horarios.map((h) => h.etiqueta)
}

describe("canchas/disponibilidad — horariosLibres", () => {
  it("ofrece todas las horas de un día vacío", async () => {
    const canchas = await horariosLibres("2026-10-15", AHORA)
    expect(canchas.map((c) => c.nombre)).toEqual(["6A", "6B", "6C", "9"])
    for (const c of canchas) {
      expect(c.horarios).toHaveLength(16)
      expect(c.horarios[0].etiqueta).toBe("09:00")
      expect(c.horarios[15].etiqueta).toBe("00:00")
      expect(new Date(c.horarios[15].inicioISO).getTime()).toBe(new Date(2026, 9, 16, 0).getTime())
    }
  })

  it("una 6 alquilada bloquea esa 6 y la 9, no las otras 6", async () => {
    await alquiler(seisA, hora(19))
    const canchas = await horariosLibres("2026-10-15", AHORA)
    expect(etiquetas(canchas, seisA)).not.toContain("19:00")
    expect(etiquetas(canchas, nueve)).not.toContain("19:00")
    expect(etiquetas(canchas, seisB)).toContain("19:00")
    expect(etiquetas(canchas, seisC)).toContain("19:00")
  })

  it("la 9 alquilada bloquea las tres 6", async () => {
    await alquiler(nueve, hora(20))
    const canchas = await horariosLibres("2026-10-15", AHORA)
    for (const id of [seisA, seisB, seisC, nueve]) expect(etiquetas(canchas, id)).not.toContain("20:00")
    expect(etiquetas(canchas, seisA)).toContain("21:00")
  })

  it("un evento ocupa la cancha", async () => {
    await prisma.reserva.create({
      data: {
        espacioId: seisB,
        fechaInicio: hora(18),
        fechaFin: hora(21),
        clienteNombre: "Cumple",
        usuarioCreacionId: usuarioId,
      },
    })
    const canchas = await horariosLibres("2026-10-15", AHORA)
    for (const h of ["18:00", "19:00", "20:00"]) {
      expect(etiquetas(canchas, seisB)).not.toContain(h)
      expect(etiquetas(canchas, nueve)).not.toContain(h)
      expect(etiquetas(canchas, seisA)).toContain(h)
    }
    expect(etiquetas(canchas, seisB)).toContain("21:00")
  })

  it("una reserva cancelada no ocupa", async () => {
    const r = await alquiler(seisA, hora(19))
    await prisma.reserva.update({ where: { id: r.id }, data: { estado: "cancelada" } })
    const canchas = await horariosLibres("2026-10-15", AHORA)
    expect(etiquetas(canchas, seisA)).toContain("19:00")
    expect(etiquetas(canchas, nueve)).toContain("19:00")
  })

  it("no ofrece horas pasadas", async () => {
    const canchas = await horariosLibres("2026-10-14", new Date(2026, 9, 14, 12, 30))
    expect(etiquetas(canchas, seisA)[0]).toBe("13:00")
  })

  it("trae el precio por tipo", async () => {
    const canchas = await horariosLibres("2026-10-15", AHORA)
    expect(canchas.find((c) => c.id === seisA)!.precioCentavos).toBe(3000000)
    expect(canchas.find((c) => c.id === nueve)!.precioCentavos).toBe(7000000)
  })
})

describe("canchas/disponibilidad — diasReservables", () => {
  it("después de medianoche con cierre 25 sigue siendo el día anterior", () => {
    const dias = diasReservables(new Date(2026, 9, 15, 0, 30), 25)
    expect(dias).toHaveLength(15)
    expect(dias[0]).toBe("2026-10-14")
    expect(dias[14]).toBe("2026-10-28")
  })

  it("con cierre 24 empieza en el día de hoy", () => {
    expect(diasReservables(new Date(2026, 9, 15, 0, 30), 24)[0]).toBe("2026-10-15")
  })
})
