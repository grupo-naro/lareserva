import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearVentaDirecta, abrirComanda, agregarItemComanda, cerrarComanda } from "@/features/comandas/service"
import { getVentasPorDia, getTopProductos, getVentasPorMedioPago } from "@/features/analytics/service"

let usuarioId: string
let cervezaId: string
let vinoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const cerveza = await prisma.producto.create({
    data: { nombre: "Cerveza", costoCentavos: 80000, precioCentavos: 150000, stockActual: 100 },
  })
  cervezaId = cerveza.id
  const vino = await prisma.producto.create({
    data: { nombre: "Vino", costoCentavos: 200000, precioCentavos: 400000, stockActual: 100 },
  })
  vinoId = vino.id
})

function rangoHoy() {
  const desde = new Date()
  desde.setHours(0, 0, 0, 0)
  const hasta = new Date()
  hasta.setHours(23, 59, 59, 999)
  return { desde, hasta }
}

describe("analytics/service", () => {
  it("suma ventas por día combinando venta directa y cuentas cerradas", async () => {
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId: cervezaId, cantidad: 2 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 300000 }],
    })

    const comanda = await abrirComanda({ usuarioId, referencia: "Mesa 1" })
    await agregarItemComanda({ comandaId: comanda.id, productoId: vinoId, cantidad: 1, usuarioId })
    await cerrarComanda({ comandaId: comanda.id, pagos: [{ medioPago: "transferencia", montoCentavos: 400000 }] })

    const ventas = await getVentasPorDia(rangoHoy())
    expect(ventas).toHaveLength(1)
    expect(ventas[0].totalCentavos).toBe(300000 + 400000)
    expect(ventas[0].cantidadVentas).toBe(2)
  })

  it("no cuenta comandas abiertas (todavía no cobradas)", async () => {
    await abrirComanda({ usuarioId, referencia: "Mesa 2" })

    const ventas = await getVentasPorDia(rangoHoy())
    expect(ventas).toHaveLength(0)
  })

  it("rankea productos por total facturado", async () => {
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId: cervezaId, cantidad: 3 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 450000 }],
    })
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId: vinoId, cantidad: 1 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 400000 }],
    })

    const top = await getTopProductos(rangoHoy(), 10)
    expect(top.map((p) => p.nombre)).toEqual(["Cerveza", "Vino"])
    expect(top[0].cantidadVendida).toBe(3)
    expect(top[0].totalCentavos).toBe(450000)
  })

  it("suma ventas por medio de pago", async () => {
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId: cervezaId, cantidad: 1 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }],
    })
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId: vinoId, cantidad: 1 }],
      pagos: [{ medioPago: "transferencia", montoCentavos: 400000 }],
    })

    const porMedio = await getVentasPorMedioPago(rangoHoy())
    expect(porMedio).toEqual([
      { medioPago: "efectivo", totalCentavos: 150000 },
      { medioPago: "transferencia", totalCentavos: 400000 },
    ])
  })

  it("no incluye ventas fuera del rango de fechas", async () => {
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId: cervezaId, cantidad: 1 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }],
    })

    const ayer = new Date()
    ayer.setDate(ayer.getDate() - 2)
    const anteAyer = new Date()
    anteAyer.setDate(anteAyer.getDate() - 3)

    const ventas = await getVentasPorDia({ desde: anteAyer, hasta: ayer })
    expect(ventas).toHaveLength(0)
  })
})
