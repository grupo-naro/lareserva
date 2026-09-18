import { prisma } from "@/lib/prisma"
import type { MedioPago } from "@prisma/client"

interface ItemInput {
  productoId: string
  cantidad: number
}

interface PagoInput {
  medioPago: MedioPago
  montoCentavos: number
}

interface CrearVentaDirectaInput {
  usuarioId: string
  items: ItemInput[]
  pagos: PagoInput[]
}

export async function crearVentaDirecta(input: CrearVentaDirectaInput) {
  if (input.items.length === 0) {
    throw new Error("La venta necesita al menos un item")
  }

  return prisma.$transaction(async (tx) => {
    const productos = await tx.producto.findMany({
      where: { id: { in: input.items.map((i) => i.productoId) } },
    })
    const productoPorId = new Map(productos.map((p) => [p.id, p]))

    // Agrupar por productoId antes de chequear stock: si el mismo producto
    // aparece en más de un item (ej. dos líneas separadas del mismo carrito),
    // el chequeo debe validar la cantidad TOTAL pedida contra el stock, no
    // cada item por separado contra el mismo stockActual sin descontar —
    // de lo contrario dos items del mismo producto podrían pasar el chequeo
    // individualmente y sobrevender.
    const cantidadPorProducto = new Map<string, number>()
    for (const item of input.items) {
      cantidadPorProducto.set(
        item.productoId,
        (cantidadPorProducto.get(item.productoId) ?? 0) + item.cantidad
      )
    }

    let totalCentavos = 0
    for (const item of input.items) {
      const producto = productoPorId.get(item.productoId)
      if (!producto) throw new Error(`Producto ${item.productoId} no existe`)
      const cantidadTotalPedida = cantidadPorProducto.get(item.productoId)!
      if (producto.stockActual < cantidadTotalPedida) {
        throw new Error(`Stock insuficiente para ${producto.nombre}`)
      }
      totalCentavos += producto.precioCentavos * item.cantidad
    }

    const totalPagado = input.pagos.reduce((acc, p) => acc + p.montoCentavos, 0)
    if (totalPagado < totalCentavos) {
      throw new Error("El pago no cubre el total de la venta")
    }

    const comanda = await tx.comanda.create({
      data: {
        tipo: "mostrador",
        estado: "cobrada",
        usuarioAperturaId: input.usuarioId,
        fechaCierre: new Date(),
      },
    })

    for (const item of input.items) {
      const producto = productoPorId.get(item.productoId)!
      await tx.comandaItem.create({
        data: {
          comandaId: comanda.id,
          productoId: item.productoId,
          cantidad: item.cantidad,
          precioUnitarioCentavos: producto.precioCentavos,
        },
      })
      await tx.movimientoStock.create({
        data: {
          productoId: item.productoId,
          usuarioId: input.usuarioId,
          tipo: "venta",
          cantidad: -item.cantidad,
          motivo: `Venta directa ${comanda.id}`,
        },
      })
      const decremento = await tx.producto.updateMany({
        where: { id: item.productoId, stockActual: { gte: item.cantidad } },
        data: { stockActual: { decrement: item.cantidad } },
      })
      if (decremento.count === 0) {
        throw new Error(`Stock insuficiente para ${producto.nombre} (venta concurrente)`)
      }
    }

    for (const pago of input.pagos) {
      await tx.pago.create({
        data: {
          comandaId: comanda.id,
          medioPago: pago.medioPago,
          montoCentavos: pago.montoCentavos,
        },
      })
    }

    return comanda
  })
}

interface AbrirComandaInput {
  usuarioId: string
  referencia: string
}

export function abrirComanda(input: AbrirComandaInput) {
  return prisma.comanda.create({
    data: {
      tipo: "evento",
      estado: "abierta",
      referencia: input.referencia,
      usuarioAperturaId: input.usuarioId,
    },
  })
}

interface AgregarItemComandaInput {
  comandaId: string
  productoId: string
  cantidad: number
  usuarioId: string
}

export async function agregarItemComanda(input: AgregarItemComandaInput) {
  return prisma.$transaction(async (tx) => {
    const comanda = await tx.comanda.findUniqueOrThrow({ where: { id: input.comandaId } })
    if (comanda.estado !== "abierta") {
      throw new Error("La comanda no está abierta")
    }

    const producto = await tx.producto.findUniqueOrThrow({ where: { id: input.productoId } })
    if (producto.stockActual < input.cantidad) {
      throw new Error(`Stock insuficiente para ${producto.nombre}`)
    }

    const item = await tx.comandaItem.create({
      data: {
        comandaId: input.comandaId,
        productoId: input.productoId,
        cantidad: input.cantidad,
        precioUnitarioCentavos: producto.precioCentavos,
      },
    })

    await tx.movimientoStock.create({
      data: {
        productoId: input.productoId,
        usuarioId: input.usuarioId,
        tipo: "venta",
        cantidad: -input.cantidad,
        motivo: `Comanda ${input.comandaId}`,
      },
    })

    const decremento = await tx.producto.updateMany({
      where: { id: input.productoId, stockActual: { gte: input.cantidad } },
      data: { stockActual: { decrement: input.cantidad } },
    })
    if (decremento.count === 0) {
      throw new Error(`Stock insuficiente para ${producto.nombre} (venta concurrente)`)
    }

    return item
  })
}

export function listComandasAbiertas() {
  return prisma.comanda.findMany({
    where: { estado: "abierta" },
    include: { items: { include: { producto: true } } },
    orderBy: { fechaApertura: "asc" },
  })
}

interface CerrarComandaInput {
  comandaId: string
  pagos: PagoInput[]
}

export async function cerrarComanda(input: CerrarComandaInput) {
  return prisma.$transaction(async (tx) => {
    const comanda = await tx.comanda.findUniqueOrThrow({
      where: { id: input.comandaId },
      include: { items: true },
    })
    if (comanda.estado !== "abierta") {
      throw new Error("La comanda no está abierta")
    }

    const totalCentavos = comanda.items.reduce(
      (acc, item) => acc + item.cantidad * item.precioUnitarioCentavos,
      0
    )
    const totalPagado = input.pagos.reduce((acc, p) => acc + p.montoCentavos, 0)
    if (totalPagado < totalCentavos) {
      throw new Error("El pago no cubre el total consumido en la comanda")
    }

    for (const pago of input.pagos) {
      await tx.pago.create({
        data: {
          comandaId: input.comandaId,
          medioPago: pago.medioPago,
          montoCentavos: pago.montoCentavos,
        },
      })
    }

    return tx.comanda.update({
      where: { id: input.comandaId },
      data: { estado: "cobrada", fechaCierre: new Date() },
    })
  })
}
