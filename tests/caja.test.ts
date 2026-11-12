import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  abrirCaja,
  registrarEgresoCaja,
  cerrarCaja,
  getCajaAbierta,
  getResumenTurno,
} from "@/features/caja/service"
import { crearAlquiler, registrarPagoReserva } from "@/features/canchas/service"
import { crearVentaDirecta, abrirComanda, agregarItemComanda, cerrarComanda } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Admin", email: "admin@test.com", passwordHash: "x", rol: "admin" },
  })
  usuarioId = usuario.id
  const producto = await prisma.producto.create({
    data: { nombre: "Cerveza", costoCentavos: 80000, precioCentavos: 150000, stockActual: 50 },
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

  it("resume el turno combinando venta directa, cuentas cerradas y egresos", async () => {
    const turno = await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })

    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 1 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }],
    })

    const comanda = await abrirComanda({ usuarioId, referencia: "Mesa 1" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 1, usuarioId })
    await cerrarComanda({ comandaId: comanda.id, pagos: [{ medioPago: "transferencia", montoCentavos: 150000 }] })

    await registrarEgresoCaja({ cajaTurnoId: turno.id, montoCentavos: 20000, motivo: "Hielo", usuarioId })

    const resumen = await getResumenTurno(turno.id)

    expect(resumen.ventasEfectivoCentavos).toBe(150000)
    expect(resumen.ventasTransferenciaCentavos).toBe(150000)
    expect(resumen.egresosCentavos).toBe(20000)
    // 500000 (inicial) + 150000 (efectivo) - 20000 (egreso) = 630000
    expect(resumen.efectivoEsperadoCentavos).toBe(630000)
  })

  it("el resumen del turno no cuenta ventas de un turno anterior", async () => {
    const turno1 = await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 1 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }],
    })
    await cerrarCaja({ cajaTurnoId: turno1.id, montoDeclaradoCentavos: 650000, usuarioId })

    const turno2 = await abrirCaja({ usuarioId, montoInicialCentavos: 300000 })
    const resumen = await getResumenTurno(turno2.id)

    expect(resumen.ventasEfectivoCentavos).toBe(0)
    expect(resumen.efectivoEsperadoCentavos).toBe(300000)
  })

  it("suma los pagos de cancha del turno al efectivo esperado y los informa aparte", async () => {
    const turno = await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    const espacio = await prisma.espacio.create({ data: { nombre: "6A", tipoCancha: "seis" } })
    const r = await crearAlquiler({
      espacioId: espacio.id,
      fechaInicio: new Date(2026, 9, 15, 20, 0, 0, 0),
      clienteNombre: "Cliente",
      precioCentavos: 3000000,
      usuarioCreacionId: usuarioId,
    })
    await registrarPagoReserva({ reservaId: r.id, medioPago: "efectivo", montoCentavos: 1000000, usuarioId })
    await registrarPagoReserva({ reservaId: r.id, medioPago: "transferencia", montoCentavos: 2000000, usuarioId })

    const resumen = await getResumenTurno(turno.id)
    expect(resumen.canchasEfectivoCentavos).toBe(1000000)
    expect(resumen.canchasTransferenciaCentavos).toBe(2000000)
    expect(resumen.ventasEfectivoCentavos).toBe(0)
    expect(resumen.efectivoEsperadoCentavos).toBe(1500000)

    const cerrado = await cerrarCaja({ cajaTurnoId: turno.id, montoDeclaradoCentavos: 1500000, usuarioId })
    expect(cerrado.efectivoEsperadoCentavos).toBe(1500000)
  })
})
