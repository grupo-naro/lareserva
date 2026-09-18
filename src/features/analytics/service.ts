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
