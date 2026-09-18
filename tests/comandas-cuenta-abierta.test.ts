import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  abrirComanda,
  agregarItemComanda,
  cancelarItemComanda,
  listComandasAbiertas,
} from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const producto = await prisma.producto.create({
    data: {
      nombre: "Fernet",
      costoCentavos: 500000,
      precioCentavos: 900000,
      stockActual: 5,
    },
  })
  productoId = producto.id
})

describe("cuentas abiertas", () => {
  it("abre una comanda de tipo evento con referencia", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 1" })
    expect(comanda.estado).toBe("abierta")
    expect(comanda.tipo).toBe("evento")
    expect(comanda.referencia).toBe("Quincho 1")
  })

  it("agregar un item descuenta stock inmediatamente, antes de cobrar", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Grupo Paintball" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 2, usuarioId })

    const producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(3)

    const comandaActualizada = await prisma.comanda.findUniqueOrThrow({
      where: { id: comanda.id },
    })
    expect(comandaActualizada.estado).toBe("abierta") // sigue abierta, no se cobró
  })

  it("rechaza agregar items a una comanda que no está abierta", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 2" })
    await prisma.comanda.update({ where: { id: comanda.id }, data: { estado: "cobrada" } })

    await expect(
      agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 1, usuarioId })
    ).rejects.toThrow(/abierta/i)
  })

  it("lista solo las comandas en estado abierta", async () => {
    await abrirComanda({ usuarioId, referencia: "Abierta 1" })
    const cerrada = await abrirComanda({ usuarioId, referencia: "Cerrada 1" })
    await prisma.comanda.update({ where: { id: cerrada.id }, data: { estado: "cobrada" } })

    const abiertas = await listComandasAbiertas()
    expect(abiertas.map((c) => c.referencia)).toEqual(["Abierta 1"])
  })

  it("cancelar un item devuelve el stock y lo saca de la comanda", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 3" })
    const item = await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 2, usuarioId })

    let producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(3) // 5 - 2

    await cancelarItemComanda({ comandaId: comanda.id, itemId: item.id, usuarioId })

    producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(5) // se devolvió

    const items = await prisma.comandaItem.findMany({ where: { comandaId: comanda.id } })
    expect(items).toHaveLength(0)

    const movimientos = await prisma.movimientoStock.findMany({
      where: { productoId },
      orderBy: { fecha: "asc" },
    })
    expect(movimientos).toHaveLength(2) // el descuento original + la devolución
    expect(movimientos[1].tipo).toBe("ajuste")
    expect(movimientos[1].cantidad).toBe(2)
  })

  it("rechaza cancelar un item de una comanda que ya no está abierta", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 4" })
    const item = await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 1, usuarioId })
    await prisma.comanda.update({ where: { id: comanda.id }, data: { estado: "cobrada" } })

    await expect(
      cancelarItemComanda({ comandaId: comanda.id, itemId: item.id, usuarioId })
    ).rejects.toThrow(/abierta/i)
  })
})
