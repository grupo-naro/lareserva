import { prisma } from "@/lib/prisma"
import type { MedioPago } from "@prisma/client"

export interface RangoFechas {
  desde: Date
  hasta: Date
}

export interface VentaPorDia {
  fecha: string
  totalCentavos: number
  cantidadVentas: number
}

export async function getVentasPorDia({ desde, hasta }: RangoFechas): Promise<VentaPorDia[]> {
  const comandas = await prisma.comanda.findMany({
    where: { estado: "cobrada", fechaCierre: { gte: desde, lte: hasta } },
    include: { items: true },
  })

  const porDia = new Map<string, VentaPorDia>()
  for (const comanda of comandas) {
    const fecha = comanda.fechaCierre!.toISOString().slice(0, 10)
    const totalComanda = comanda.items.reduce((acc, i) => acc + i.cantidad * i.precioUnitarioCentavos, 0)
    const actual = porDia.get(fecha) ?? { fecha, totalCentavos: 0, cantidadVentas: 0 }
    actual.totalCentavos += totalComanda
    actual.cantidadVentas += 1
    porDia.set(fecha, actual)
  }

  return [...porDia.values()].sort((a, b) => a.fecha.localeCompare(b.fecha))
}

export interface ProductoRanking {
  productoId: string
  nombre: string
  cantidadVendida: number
  totalCentavos: number
}

export async function getTopProductos({ desde, hasta }: RangoFechas, limite: number): Promise<ProductoRanking[]> {
  const items = await prisma.comandaItem.findMany({
    where: { comanda: { estado: "cobrada", fechaCierre: { gte: desde, lte: hasta } } },
    include: { producto: true },
  })

  const porProducto = new Map<string, ProductoRanking>()
  for (const item of items) {
    const actual = porProducto.get(item.productoId) ?? {
      productoId: item.productoId,
      nombre: item.producto.nombre,
      cantidadVendida: 0,
      totalCentavos: 0,
    }
    actual.cantidadVendida += item.cantidad
    actual.totalCentavos += item.cantidad * item.precioUnitarioCentavos
    porProducto.set(item.productoId, actual)
  }

  return [...porProducto.values()].sort((a, b) => b.totalCentavos - a.totalCentavos).slice(0, limite)
}

export interface VentaPorMedioPago {
  medioPago: MedioPago
  totalCentavos: number
}

export async function getVentasPorMedioPago({ desde, hasta }: RangoFechas): Promise<VentaPorMedioPago[]> {
  const pagos = await prisma.pago.findMany({
    where: { comanda: { estado: "cobrada", fechaCierre: { gte: desde, lte: hasta } } },
  })

  const porMedio = new Map<MedioPago, number>()
  for (const pago of pagos) {
    porMedio.set(pago.medioPago, (porMedio.get(pago.medioPago) ?? 0) + pago.montoCentavos)
  }

  return (["efectivo", "transferencia"] as const).map((medioPago) => ({
    medioPago,
    totalCentavos: porMedio.get(medioPago) ?? 0,
  }))
}

export interface ReservaPorDia {
  fecha: string
  cantidad: number
}

// A diferencia de las ventas (que se cuentan por fechaCierre, cuándo se
// concretó el pago), acá se cuenta por createdAt: la actividad de carga de
// reservas, no cuándo va a ocurrir el evento (eso ya lo muestra la vista de
// mes de la Agenda).
export async function getReservasPorDia({ desde, hasta }: RangoFechas): Promise<ReservaPorDia[]> {
  const reservas = await prisma.reserva.findMany({
    where: { tipo: { not: "alquiler_cancha" }, createdAt: { gte: desde, lte: hasta } },
    select: { createdAt: true },
  })

  const porDia = new Map<string, number>()
  for (const r of reservas) {
    const fecha = r.createdAt.toISOString().slice(0, 10)
    porDia.set(fecha, (porDia.get(fecha) ?? 0) + 1)
  }

  return [...porDia.entries()]
    .map(([fecha, cantidad]) => ({ fecha, cantidad }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
}

export interface EspacioRanking {
  espacioId: string
  nombre: string
  cantidad: number
}

// Acá sí importa cuándo ocurre el evento (fechaInicio), no cuándo se cargó
// la reserva: la pregunta es "qué espacio se usa más en este período".
export async function getOcupacionPorEspacio({ desde, hasta }: RangoFechas, limite: number): Promise<EspacioRanking[]> {
  const reservas = await prisma.reserva.findMany({
    where: { tipo: { not: "alquiler_cancha" }, estado: "confirmada", fechaInicio: { gte: desde, lte: hasta } },
    include: { espacio: true },
  })

  const porEspacio = new Map<string, EspacioRanking>()
  for (const r of reservas) {
    const actual = porEspacio.get(r.espacioId) ?? { espacioId: r.espacioId, nombre: r.espacio.nombre, cantidad: 0 }
    actual.cantidad += 1
    porEspacio.set(r.espacioId, actual)
  }

  return [...porEspacio.values()].sort((a, b) => b.cantidad - a.cantidad).slice(0, limite)
}

export interface TasaCancelacion {
  confirmadas: number
  canceladas: number
}

export async function getTasaCancelacion({ desde, hasta }: RangoFechas): Promise<TasaCancelacion> {
  const reservas = await prisma.reserva.findMany({
    where: { tipo: { not: "alquiler_cancha" }, createdAt: { gte: desde, lte: hasta } },
    select: { estado: true },
  })

  let confirmadas = 0
  let canceladas = 0
  for (const r of reservas) {
    if (r.estado === "confirmada") confirmadas += 1
    else canceladas += 1
  }
  return { confirmadas, canceladas }
}
