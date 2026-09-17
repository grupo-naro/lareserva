import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { registrarEntradaStock, registrarAjusteStock } from "@/features/stock/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Snacks" } })
  const producto = await prisma.producto.create({
    data: {
      nombre: "Papas",
      categoriaId: categoria.id,
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 10,
      stockMinimo: 5,
    },
  })
  productoId = producto.id
})

describe("stock/service", () => {
  it("una entrada suma al stock actual y crea el movimiento", async () => {
    const producto = await registrarEntradaStock({
      productoId,
      cantidad: 15,
      motivo: "Compra proveedor",
      usuarioId,
    })
    expect(producto.stockActual).toBe(25)

    const movimientos = await prisma.movimientoStock.findMany({ where: { productoId } })
    expect(movimientos).toHaveLength(1)
    expect(movimientos[0].tipo).toBe("entrada")
    expect(movimientos[0].cantidad).toBe(15)
  })

  it("un ajuste negativo (merma) resta del stock actual", async () => {
    const producto = await registrarAjusteStock({
      productoId,
      cantidad: -3,
      motivo: "Rotura",
      usuarioId,
    })
    expect(producto.stockActual).toBe(7)

    const movimientos = await prisma.movimientoStock.findMany({ where: { productoId } })
    expect(movimientos[0].tipo).toBe("ajuste")
    expect(movimientos[0].cantidad).toBe(-3)
  })

  it("rechaza una entrada con cantidad no positiva", async () => {
    await expect(
      registrarEntradaStock({ productoId, cantidad: 0, motivo: "x", usuarioId })
    ).rejects.toThrow()
  })

  it("rechaza un ajuste sin motivo", async () => {
    await expect(
      registrarAjusteStock({ productoId, cantidad: -1, motivo: "", usuarioId })
    ).rejects.toThrow()
  })
})
