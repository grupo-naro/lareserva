import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearVentaDirecta, abrirComanda, agregarItemComanda, cerrarComanda } from "@/features/comandas/service"
import { crearEspacio, crearReserva, cancelarReserva } from "@/features/agenda/service"
import {
  getVentasPorDia,
  getTopProductos,
  getVentasPorMedioPago,
  getReservasPorDia,
  getOcupacionPorEspacio,
  getTasaCancelacion,
} from "@/features/analytics/service"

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

describe("analytics/service — eventos (reservas)", () => {
  function enUnosDias(dias: number, horas = 20) {
    const d = new Date()
    d.setDate(d.getDate() + dias)
    d.setHours(horas, 0, 0, 0)
    return d
  }

  it("cuenta reservas creadas por día", async () => {
    const quincho = await crearEspacio({ nombre: "Quincho" })
    await crearReserva({
      espacioId: quincho.id,
      fechaInicio: enUnosDias(3),
      fechaFin: enUnosDias(3, 23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })
    await crearReserva({
      espacioId: quincho.id,
      fechaInicio: enUnosDias(5),
      fechaFin: enUnosDias(5, 23),
      clienteNombre: "Ana",
      usuarioCreacionId: usuarioId,
    })

    const porDia = await getReservasPorDia(rangoHoy())
    expect(porDia).toHaveLength(1)
    expect(porDia[0].cantidad).toBe(2)
  })

  it("no cuenta reservas creadas fuera del rango", async () => {
    const quincho = await crearEspacio({ nombre: "Quincho" })
    await crearReserva({
      espacioId: quincho.id,
      fechaInicio: enUnosDias(3),
      fechaFin: enUnosDias(3, 23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const ayer = new Date()
    ayer.setDate(ayer.getDate() - 2)
    const anteAyer = new Date()
    anteAyer.setDate(anteAyer.getDate() - 3)

    const porDia = await getReservasPorDia({ desde: anteAyer, hasta: ayer })
    expect(porDia).toHaveLength(0)
  })

  it("rankea espacios por cantidad de reservas cuyo evento cae en el rango", async () => {
    const quincho = await crearEspacio({ nombre: "Quincho" })
    const cancha = await crearEspacio({ nombre: "Cancha" })

    await crearReserva({
      espacioId: quincho.id,
      fechaInicio: enUnosDias(2),
      fechaFin: enUnosDias(2, 23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })
    await crearReserva({
      espacioId: quincho.id,
      fechaInicio: enUnosDias(4),
      fechaFin: enUnosDias(4, 23),
      clienteNombre: "Ana",
      usuarioCreacionId: usuarioId,
    })
    await crearReserva({
      espacioId: cancha.id,
      fechaInicio: enUnosDias(1),
      fechaFin: enUnosDias(1, 21),
      clienteNombre: "Pedro",
      usuarioCreacionId: usuarioId,
    })

    const rango = { desde: new Date(), hasta: enUnosDias(30) }
    const ocupacion = await getOcupacionPorEspacio(rango, 10)
    expect(ocupacion[0]).toMatchObject({ nombre: "Quincho", cantidad: 2 })
    expect(ocupacion[1]).toMatchObject({ nombre: "Cancha", cantidad: 1 })
  })

  it("calcula confirmadas vs. canceladas entre las reservas creadas en el rango", async () => {
    const quincho = await crearEspacio({ nombre: "Quincho" })
    await crearReserva({
      espacioId: quincho.id,
      fechaInicio: enUnosDias(3),
      fechaFin: enUnosDias(3, 23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })
    const paraCancelar = await crearReserva({
      espacioId: quincho.id,
      fechaInicio: enUnosDias(5),
      fechaFin: enUnosDias(5, 23),
      clienteNombre: "Ana",
      usuarioCreacionId: usuarioId,
    })
    await cancelarReserva(paraCancelar.id)

    const tasa = await getTasaCancelacion(rangoHoy())
    expect(tasa.confirmadas).toBe(1)
    expect(tasa.canceladas).toBe(1)
  })

  it("las métricas de agenda no cuentan alquileres de cancha", async () => {
    const { crearAlquiler } = await import("@/features/canchas/service")
    const { guardarConfigCanchas } = await import("@/features/canchas/config")
    await guardarConfigCanchas({
      precioSeisCentavos: 3000000,
      precioNueveCentavos: 7000000,
      senaSugeridaCentavos: 1000000,
      horaApertura: 9,
      horaCierre: 25,
    })
    const seis = await prisma.espacio.create({ data: { nombre: "6A", tipoCancha: "seis", orden: 1 } })
    const inicio = new Date()
    inicio.setDate(inicio.getDate() + 1)
    inicio.setHours(20, 0, 0, 0)
    await crearAlquiler({
      espacioId: seis.id,
      fechaInicio: inicio,
      clienteNombre: "Cliente",
      usuarioCreacionId: usuarioId,
    })
    const b = await crearAlquiler({
      espacioId: seis.id,
      fechaInicio: new Date(inicio.getTime() + 3600000),
      clienteNombre: "Cliente",
      usuarioCreacionId: usuarioId,
    })
    await cancelarReserva(b.id)

    const rango = { desde: new Date(Date.now() - 86400000), hasta: new Date(Date.now() + 30 * 86400000) }
    expect(await getReservasPorDia(rango)).toEqual([])
    expect(await getOcupacionPorEspacio(rango, 10)).toEqual([])
    expect(await getTasaCancelacion(rango)).toEqual({ confirmadas: 0, canceladas: 0 })
  })
})
