import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { abrirComanda, agregarItemComanda, cerrarComanda } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: { nombre: "Cerveza", categoriaId: categoria.id, costoCentavos: 80000, precioCentavos: 150000, stockActual: 10 },
  })
  productoId = producto.id
})

describe("cerrarComanda", () => {
  it("cierra la comanda con un pago único y calcula el total desde los items", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 1" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 3, usuarioId })

    const cerrada = await cerrarComanda({
      comandaId: comanda.id,
      pagos: [{ medioPago: "efectivo", montoCentavos: 450000 }],
    })

    expect(cerrada.estado).toBe("cobrada")
    expect(cerrada.fechaCierre).not.toBeNull()
  })

  it("acepta pago mixto que en conjunto cubre el total", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Grupo Paintball" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 2, usuarioId })

    const cerrada = await cerrarComanda({
      comandaId: comanda.id,
      pagos: [
        { medioPago: "efectivo", montoCentavos: 200000 },
        { medioPago: "transferencia", montoCentavos: 100000 },
      ],
    })
    expect(cerrada.estado).toBe("cobrada")

    const pagos = await prisma.pago.findMany({ where: { comandaId: comanda.id } })
    expect(pagos).toHaveLength(2)
  })

  it("rechaza el cierre si el pago no cubre el total consumido", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 3" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 5, usuarioId })

    await expect(
      cerrarComanda({
        comandaId: comanda.id,
        pagos: [{ medioPago: "efectivo", montoCentavos: 1 }],
      })
    ).rejects.toThrow(/pago/i)

    const sinCerrar = await prisma.comanda.findUniqueOrThrow({ where: { id: comanda.id } })
    expect(sinCerrar.estado).toBe("abierta")
  })

  it("rechaza cerrar una comanda que ya está cobrada", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 4" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 1, usuarioId })
    await cerrarComanda({ comandaId: comanda.id, pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }] })

    await expect(
      cerrarComanda({ comandaId: comanda.id, pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }] })
    ).rejects.toThrow(/abierta/i)
  })
})
