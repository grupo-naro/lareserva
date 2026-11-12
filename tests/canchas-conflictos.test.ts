import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearEvento } from "@/features/agenda/service"
import { espaciosQueChocan } from "@/features/canchas/conflictos"

let usuarioId: string
let seisA: string
let seisB: string
let nueve: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  seisA = (await prisma.espacio.create({ data: { nombre: "6A", tipoCancha: "seis" } })).id
  seisB = (await prisma.espacio.create({ data: { nombre: "6B", tipoCancha: "seis" } })).id
  await prisma.espacio.create({ data: { nombre: "6C", tipoCancha: "seis" } })
  nueve = (await prisma.espacio.create({ data: { nombre: "9", tipoCancha: "nueve" } })).id
})

function hora(h: number, m = 0) {
  return new Date(2026, 9, 15, h, m, 0, 0)
}

function sembrar(espacioId: string, inicio: Date, fin: Date, estado: "confirmada" | "cancelada" = "confirmada") {
  return prisma.reserva.create({
    data: { espacioId, fechaInicio: inicio, fechaFin: fin, clienteNombre: "Previo", estado, usuarioCreacionId: usuarioId },
  })
}

function pata(espacioId: string, inicio: Date, fin: Date) {
  return crearEvento({
    nombre: "Evento",
    usuarioCreacionId: usuarioId,
    patas: [{ espacioId, fechaInicio: inicio, fechaFin: fin }],
  })
}

describe("canchas/conflictos", () => {
  it("espaciosQueChocan: la 9 choca con las tres 6; una 6 solo con sí misma y la 9", () => {
    const canchas = [
      { id: "a", tipoCancha: "seis" as const },
      { id: "b", tipoCancha: "seis" as const },
      { id: "c", tipoCancha: "seis" as const },
      { id: "n", tipoCancha: "nueve" as const },
    ]
    expect(espaciosQueChocan(canchas[3], canchas).sort()).toEqual(["a", "b", "c", "n"])
    expect(espaciosQueChocan(canchas[0], canchas).sort()).toEqual(["a", "n"])
    expect(espaciosQueChocan({ id: "x", tipoCancha: null }, canchas)).toEqual(["x"])
  })

  it("reserva en la 9 bloquea una pata de evento en 6A a la misma hora", async () => {
    await sembrar(nueve, hora(20), hora(21))
    await expect(pata(seisA, hora(20), hora(21))).rejects.toThrow(/superpone/)
  })

  it("pata de evento en 6A bloquea la 9 a la misma hora", async () => {
    await sembrar(seisA, hora(20), hora(21))
    await expect(pata(nueve, hora(20), hora(21))).rejects.toThrow(/superpone/)
  })

  it("6A y 6B a la misma hora conviven", async () => {
    await sembrar(seisA, hora(20), hora(21))
    await expect(pata(seisB, hora(20), hora(21))).resolves.toBeTruthy()
    expect(await prisma.reserva.count()).toBe(2)
  })

  it("pata 18:30–19:30 en 6B bloquea la 9 de 19 a 20", async () => {
    await pata(seisB, hora(18, 30), hora(19, 30))
    await expect(pata(nueve, hora(19), hora(20))).rejects.toThrow(/superpone/)
  })

  it("una reserva cancelada en la 9 no bloquea 6A", async () => {
    await sembrar(nueve, hora(20), hora(21), "cancelada")
    await expect(pata(seisA, hora(20), hora(21))).resolves.toBeTruthy()
  })

  it("dos altas simultáneas (9 y 6A, misma hora) — exactamente una se crea", async () => {
    const resultados = await Promise.allSettled([
      pata(nueve, hora(20), hora(21)),
      pata(seisA, hora(20), hora(21)),
    ])
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1)
    expect(resultados.filter((r) => r.status === "rejected")).toHaveLength(1)
    expect(await prisma.reserva.count()).toBe(1)
  })
})
