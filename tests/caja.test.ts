import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  abrirCaja,
  registrarEgresoCaja,
  cerrarCaja,
  getCajaAbierta,
} from "@/features/caja/service"
import { crearVentaDirecta } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Admin", email: "admin@test.com", passwordHash: "x", rol: "admin" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: { nombre: "Cerveza", categoriaId: categoria.id, costoCentavos: 80000, precioCentavos: 150000, stockActual: 50 },
  })
  productoId = producto.id
})

describe("caja/service", () => {
  it("abre una caja y la expone como caja abierta actual", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    const abierta = await getCajaAbierta()
    expect(abierta?.montoInicialCentavos).toBe(500000)
  })

  it("rechaza abrir una segunda caja mientras hay una abierta", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    await expect(abrirCaja({ usuarioId, montoInicialCentavos: 100000 })).rejects.toThrow(/abierta/i)
  })

  it("cierra la caja calculando la diferencia entre lo esperado y lo declarado", async () => {
    const turno = await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })

    // Una venta en efectivo suma al efectivo esperado
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 1 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }],
    })

    // Un egreso resta del efectivo esperado
    await registrarEgresoCaja({
      cajaTurnoId: turno.id,
      montoCentavos: 20000,
      motivo: "Compra de hielo",
      usuarioId,
    })

    // Esperado: 500000 + 150000 - 20000 = 630000
    const cerrado = await cerrarCaja({
      cajaTurnoId: turno.id,
      montoDeclaradoCentavos: 625000,
      usuarioId,
    })

    expect(cerrado.estado).toBe("cerrada")
    expect(cerrado.montoDeclaradoCentavos).toBe(625000)
    expect(cerrado.efectivoEsperadoCentavos).toBe(630000)
    expect(cerrado.diferenciaCentavos).toBe(-5000)
  })

  it("rechaza registrar un egreso si la caja no está abierta", async () => {
    const turno = await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    await cerrarCaja({ cajaTurnoId: turno.id, montoDeclaradoCentavos: 500000, usuarioId })

    await expect(
      registrarEgresoCaja({ cajaTurnoId: turno.id, montoCentavos: 1000, motivo: "x", usuarioId })
    ).rejects.toThrow(/abierta/i)
  })
})
