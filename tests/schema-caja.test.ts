import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

let usuarioId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Admin", email: "admin@test.com", passwordHash: "x", rol: "admin" },
  })
  usuarioId = usuario.id
})

describe("esquema de caja", () => {
  it("abre un turno de caja con monto inicial", async () => {
    const turno = await prisma.cajaTurno.create({
      data: { usuarioAperturaId: usuarioId, montoInicialCentavos: 500000 },
    })
    expect(turno.estado).toBe("abierta")
  })

  it("registra un movimiento de egreso ligado al turno", async () => {
    const turno = await prisma.cajaTurno.create({
      data: { usuarioAperturaId: usuarioId, montoInicialCentavos: 500000 },
    })
    const movimiento = await prisma.cajaMovimiento.create({
      data: {
        cajaTurnoId: turno.id,
        tipo: "egreso",
        montoCentavos: 20000,
        motivo: "Compra de hielo",
        usuarioId,
      },
    })
    expect(movimiento.tipo).toBe("egreso")
  })

  it("cierra el turno con monto declarado", async () => {
    const turno = await prisma.cajaTurno.create({
      data: { usuarioAperturaId: usuarioId, montoInicialCentavos: 500000 },
    })
    const cerrado = await prisma.cajaTurno.update({
      where: { id: turno.id },
      data: {
        estado: "cerrada",
        usuarioCierreId: usuarioId,
        montoDeclaradoCentavos: 480000,
        fechaCierre: new Date(),
      },
    })
    expect(cerrado.estado).toBe("cerrada")
  })
})
