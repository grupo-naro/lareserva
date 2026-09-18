import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearVentaDirecta, abrirComanda, agregarItemComanda } from "@/features/comandas/service"

let usuarioId: string
let cocaId: string
let fernetId: string
let fernetConCocaId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id

  const coca = await prisma.producto.create({
    data: { nombre: "Coca-Cola", costoCentavos: 10, precioCentavos: 20, stockActual: 5000, unidad: "ml" },
  })
  cocaId = coca.id

  const fernet = await prisma.producto.create({
    data: { nombre: "Fernet", costoCentavos: 30, precioCentavos: 60, stockActual: 3000, unidad: "ml" },
  })
  fernetId = fernet.id

  const fernetConCoca = await prisma.producto.create({
    data: { nombre: "Fernet con Coca 1L", costoCentavos: 150000, precioCentavos: 250000 },
  })
  fernetConCocaId = fernetConCoca.id

  await prisma.recetaItem.createMany({
    data: [
      { productoId: fernetConCocaId, ingredienteId: cocaId, cantidad: 700 },
      { productoId: fernetConCocaId, ingredienteId: fernetId, cantidad: 300 },
    ],
  })
})

describe("venta de productos con receta", () => {
  it("crearVentaDirecta descuenta los ingredientes según la receta, no el stock propio del compuesto", async () => {
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId: fernetConCocaId, cantidad: 2 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 500000 }],
    })

    const coca = await prisma.producto.findUniqueOrThrow({ where: { id: cocaId } })
    const fernet = await prisma.producto.findUniqueOrThrow({ where: { id: fernetId } })
    const fernetConCoca = await prisma.producto.findUniqueOrThrow({ where: { id: fernetConCocaId } })

    expect(coca.stockActual).toBe(5000 - 1400)
    expect(fernet.stockActual).toBe(3000 - 600)
    expect(fernetConCoca.stockActual).toBe(0) // no tiene stock propio, nunca se toca

    const movimientos = await prisma.movimientoStock.findMany({
      orderBy: { cantidad: "asc" },
    })
    expect(movimientos).toHaveLength(2)
    expect(movimientos.map((m) => m.productoId).sort()).toEqual([cocaId, fernetId].sort())
  })

  it("rechaza la venta si un ingrediente no tiene stock suficiente", async () => {
    await expect(
      crearVentaDirecta({
        usuarioId,
        items: [{ productoId: fernetConCocaId, cantidad: 20 }], // pide 6000ml de Fernet, solo hay 3000
        pagos: [{ medioPago: "efectivo", montoCentavos: 5000000 }],
      })
    ).rejects.toThrow(/stock/i)

    const fernet = await prisma.producto.findUniqueOrThrow({ where: { id: fernetId } })
    expect(fernet.stockActual).toBe(3000) // no se modificó nada
  })

  it("agrega un producto con receta a una comanda y descuenta ingredientes", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 1" })
    await agregarItemComanda({
      comandaId: comanda.id,
      productoId: fernetConCocaId,
      cantidad: 1,
      usuarioId,
    })

    const coca = await prisma.producto.findUniqueOrThrow({ where: { id: cocaId } })
    const fernet = await prisma.producto.findUniqueOrThrow({ where: { id: fernetId } })
    expect(coca.stockActual).toBe(5000 - 700)
    expect(fernet.stockActual).toBe(3000 - 300)
  })

  it("suma el consumo de un ingrediente compartido entre una venta directa y un producto compuesto", async () => {
    // La misma venta pide 1 Fernet con Coca (700ml de Coca) + un vaso de Coca-Cola directo (2000ml)
    await crearVentaDirecta({
      usuarioId,
      items: [
        { productoId: fernetConCocaId, cantidad: 1 },
        { productoId: cocaId, cantidad: 2000 },
      ],
      pagos: [{ medioPago: "efectivo", montoCentavos: 500000 }],
    })

    const coca = await prisma.producto.findUniqueOrThrow({ where: { id: cocaId } })
    expect(coca.stockActual).toBe(5000 - 700 - 2000)
  })

  it("rechaza si el consumo combinado (directo + receta) del mismo ingrediente supera el stock", async () => {
    await expect(
      crearVentaDirecta({
        usuarioId,
        items: [
          { productoId: fernetConCocaId, cantidad: 1 }, // 700ml de Coca
          { productoId: cocaId, cantidad: 4500 }, // + 4500ml directo = 5200ml, solo hay 5000
        ],
        pagos: [{ medioPago: "efectivo", montoCentavos: 500000 }],
      })
    ).rejects.toThrow(/stock/i)

    const coca = await prisma.producto.findUniqueOrThrow({ where: { id: cocaId } })
    expect(coca.stockActual).toBe(5000) // no se modificó nada
  })
})

describe("venta directa por envase (contenidoPorEnvase)", () => {
  it("descuenta el contenido del envase por cada unidad vendida, y cobra el precio por envase", async () => {
    const usuario = await prisma.usuario.create({
      data: { nombre: "Cajero2", email: "cajero2@test.com", passwordHash: "x", rol: "cajero" },
    })
    const cocaEnvasada = await prisma.producto.create({
      data: {
        nombre: "Coca-Cola 2.5L",
        costoCentavos: 30000,
        precioCentavos: 50000,
        stockActual: 37500, // 15 envases de 2500ml
        unidad: "ml",
        contenidoPorEnvase: 2500,
      },
    })

    const comanda = await crearVentaDirecta({
      usuarioId: usuario.id,
      items: [{ productoId: cocaEnvasada.id, cantidad: 2 }], // 2 botellas
      pagos: [{ medioPago: "efectivo", montoCentavos: 100000 }],
    })

    const actualizado = await prisma.producto.findUniqueOrThrow({ where: { id: cocaEnvasada.id } })
    expect(actualizado.stockActual).toBe(37500 - 2 * 2500) // descuenta 5000ml, no "2"

    const items = await prisma.comandaItem.findMany({ where: { comandaId: comanda.id } })
    expect(items[0].cantidad).toBe(2) // el ticket muestra "2x", no 5000
    expect(items[0].precioUnitarioCentavos).toBe(50000) // precio por botella, sin tocar

    const movimientos = await prisma.movimientoStock.findMany({ where: { productoId: cocaEnvasada.id } })
    expect(movimientos[0].cantidad).toBe(-5000)
  })

  it("rechaza la venta si no alcanzan los envases pedidos", async () => {
    const usuario = await prisma.usuario.create({
      data: { nombre: "Cajero3", email: "cajero3@test.com", passwordHash: "x", rol: "cajero" },
    })
    const fernetEnvasado = await prisma.producto.create({
      data: {
        nombre: "Fernet 1L (envasado)",
        costoCentavos: 400000,
        precioCentavos: 500000,
        stockActual: 1000, // solo 1 botella
        unidad: "ml",
        contenidoPorEnvase: 1000,
      },
    })

    await expect(
      crearVentaDirecta({
        usuarioId: usuario.id,
        items: [{ productoId: fernetEnvasado.id, cantidad: 2 }], // pide 2 botellas, solo hay 1
        pagos: [{ medioPago: "efectivo", montoCentavos: 1000000 }],
      })
    ).rejects.toThrow(/stock/i)

    const actualizado = await prisma.producto.findUniqueOrThrow({ where: { id: fernetEnvasado.id } })
    expect(actualizado.stockActual).toBe(1000)
  })
})
