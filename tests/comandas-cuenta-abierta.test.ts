import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { abrirComanda, agregarItemComanda, listComandasAbiertas } from "@/features/comandas/service"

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
      nombre: "Fernet",
      categoriaId: categoria.id,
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
})
