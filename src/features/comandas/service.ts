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
      await tx.producto.update({
        where: { id: item.productoId },
        data: { stockActual: { decrement: item.cantidad } },
      })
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
