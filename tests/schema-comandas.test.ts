import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: { nombre: "Cerveza", categoriaId: categoria.id, costoCentavos: 1000, precioCentavos: 2000 },
  })
  productoId = producto.id
})

describe("esquema de comandas", () => {
  it("crea una comanda abierta de tipo evento con referencia libre", async () => {
    const comanda = await prisma.comanda.create({
      data: { tipo: "evento", referencia: "Quincho 1", usuarioAperturaId: usuarioId },
    })
    expect(comanda.estado).toBe("abierta")
    expect(comanda.referencia).toBe("Quincho 1")
  })

  it("agrega items a una comanda", async () => {
    const comanda = await prisma.comanda.create({
      data: { tipo: "mostrador", usuarioAperturaId: usuarioId },
    })
    const item = await prisma.comandaItem.create({
      data: { comandaId: comanda.id, productoId, cantidad: 2, precioUnitarioCentavos: 2000 },
    })
    expect(item.cantidad).toBe(2)
  })

  it("permite múltiples pagos sobre la misma comanda (pago mixto)", async () => {
    const comanda = await prisma.comanda.create({
      data: { tipo: "evento", usuarioAperturaId: usuarioId },
    })
    await prisma.pago.create({
      data: { comandaId: comanda.id, medioPago: "efectivo", montoCentavos: 100000 },
    })
    await prisma.pago.create({
      data: { comandaId: comanda.id, medioPago: "transferencia", montoCentavos: 50000 },
    })
    const pagos = await prisma.pago.findMany({ where: { comandaId: comanda.id } })
    expect(pagos).toHaveLength(2)
  })
})
