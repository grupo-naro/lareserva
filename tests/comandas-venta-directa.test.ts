import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearVentaDirecta } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: {
      nombre: "Cerveza",
      categoriaId: categoria.id,
      costoCentavos: 80000,
      precioCentavos: 150000,
      stockActual: 10,
    },
  })
  productoId = producto.id
})

describe("crearVentaDirecta", () => {
  it("crea la comanda cobrada, sus items, el pago y descuenta stock", async () => {
    const comanda = await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 2 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 300000 }],
    })

    expect(comanda.estado).toBe("cobrada")
    expect(comanda.tipo).toBe("mostrador")

    const items = await prisma.comandaItem.findMany({ where: { comandaId: comanda.id } })
    expect(items).toHaveLength(1)
    expect(items[0].cantidad).toBe(2)
    expect(items[0].precioUnitarioCentavos).toBe(150000)

    const producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(8)

    const movimientos = await prisma.movimientoStock.findMany({ where: { productoId } })
    expect(movimientos).toHaveLength(1)
    expect(movimientos[0].tipo).toBe("venta")
    expect(movimientos[0].cantidad).toBe(-2)
  })

  it("soporta pago mixto (efectivo + transferencia)", async () => {
    const comanda = await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 1 }],
      pagos: [
        { medioPago: "efectivo", montoCentavos: 100000 },
        { medioPago: "transferencia", montoCentavos: 50000 },
      ],
    })
    const pagos = await prisma.pago.findMany({ where: { comandaId: comanda.id } })
    expect(pagos).toHaveLength(2)
  })

  it("rechaza la venta si no hay stock suficiente", async () => {
    await expect(
      crearVentaDirecta({
        usuarioId,
        items: [{ productoId, cantidad: 999 }],
        pagos: [{ medioPago: "efectivo", montoCentavos: 100 }],
      })
    ).rejects.toThrow(/stock/i)

    const producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(10) // no se modificó nada
  })

  it("rechaza la venta si dos items del mismo producto suman más que el stock disponible", async () => {
    await expect(
      crearVentaDirecta({
        usuarioId,
        items: [
          { productoId, cantidad: 6 },
          { productoId, cantidad: 6 },
        ],
        pagos: [{ medioPago: "efectivo", montoCentavos: 1800000 }],
      })
    ).rejects.toThrow(/stock/i)

    const producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(10) // no se modificó nada
  })

  it("rechaza la venta si la suma de pagos no cubre el total", async () => {
    await expect(
      crearVentaDirecta({
        usuarioId,
        items: [{ productoId, cantidad: 1 }],
        pagos: [{ medioPago: "efectivo", montoCentavos: 1 }],
      })
    ).rejects.toThrow(/pago/i)
  })
})
