import { prisma } from "@/lib/prisma"
import type { MedioPago, Prisma } from "@prisma/client"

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

// Convierte los items vendidos en lo que realmente hay que descontar de
// stock:
// - Si un producto tiene receta (ej. "Fernet con Coca 1L"), no tiene stock
//   propio significativo — se descuenta cada ingrediente según su proporción.
// - Si no tiene receta pero se vende por envase (ej. una Coca-Cola entera,
//   con contenidoPorEnvase = 2500ml), la "cantidad" que cargó el cajero son
//   envases — se descuenta cantidad * contenidoPorEnvase de la unidad base.
// - Si no tiene receta ni contenidoPorEnvase, se descuenta su propio stock
//   1:1 como antes (ej. una cerveza contada por unidad).
// Se agrega por ingrediente/producto final ANTES de chequear/descontar: así,
// si dos items (directos o vía receta) terminan tocando el mismo producto
// base, se valida la demanda total y no se puede sobrevender.
async function resolverConsumoIngredientes(
  tx: Prisma.TransactionClient,
  items: ItemInput[]
): Promise<Map<string, number>> {
  const productoIds = [...new Set(items.map((i) => i.productoId))]
  const [recetas, productos] = await Promise.all([
    tx.recetaItem.findMany({ where: { productoId: { in: productoIds } } }),
    tx.producto.findMany({
      where: { id: { in: productoIds } },
      select: { id: true, contenidoPorEnvase: true },
    }),
  ])
  const recetaPorProducto = new Map<string, typeof recetas>()
  for (const r of recetas) {
    const lista = recetaPorProducto.get(r.productoId) ?? []
    lista.push(r)
    recetaPorProducto.set(r.productoId, lista)
  }
  const envasePorProducto = new Map(productos.map((p) => [p.id, p.contenidoPorEnvase]))

  const consumo = new Map<string, number>()
  for (const item of items) {
    const receta = recetaPorProducto.get(item.productoId)
    if (receta && receta.length > 0) {
      for (const r of receta) {
        consumo.set(r.ingredienteId, (consumo.get(r.ingredienteId) ?? 0) + r.cantidad * item.cantidad)
      }
    } else {
      const factor = envasePorProducto.get(item.productoId) ?? 1
      consumo.set(item.productoId, (consumo.get(item.productoId) ?? 0) + item.cantidad * factor)
    }
  }
  return consumo
}

export async function crearVentaDirecta(input: CrearVentaDirectaInput) {
  if (input.items.length === 0) {
    throw new Error("La venta necesita al menos un item")
  }

  return prisma.$transaction(async (tx) => {
    const productoIdsVendidos = [...new Set(input.items.map((i) => i.productoId))]
    const productos = await tx.producto.findMany({ where: { id: { in: productoIdsVendidos } } })
    const productoPorId = new Map(productos.map((p) => [p.id, p]))

    for (const item of input.items) {
      if (!productoPorId.has(item.productoId)) {
        throw new Error(`Producto ${item.productoId} no existe`)
      }
    }

    const consumoPorIngrediente = await resolverConsumoIngredientes(tx, input.items)

    const ingredienteIdsFaltantes = [...consumoPorIngrediente.keys()].filter(
      (id) => !productoPorId.has(id)
    )
    if (ingredienteIdsFaltantes.length > 0) {
      const extra = await tx.producto.findMany({ where: { id: { in: ingredienteIdsFaltantes } } })
      for (const p of extra) productoPorId.set(p.id, p)
    }

    let totalCentavos = 0
    for (const item of input.items) {
      totalCentavos += productoPorId.get(item.productoId)!.precioCentavos * item.cantidad
    }

    for (const [ingredienteId, cantidad] of consumoPorIngrediente) {
      const ingrediente = productoPorId.get(ingredienteId)!
      if (ingrediente.stockActual < cantidad) {
        throw new Error(`Stock insuficiente para ${ingrediente.nombre}`)
      }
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
    }

    for (const [ingredienteId, cantidad] of consumoPorIngrediente) {
      const ingrediente = productoPorId.get(ingredienteId)!
      await tx.movimientoStock.create({
        data: {
          productoId: ingredienteId,
          usuarioId: input.usuarioId,
          tipo: "venta",
          cantidad: -cantidad,
          motivo: `Venta directa ${comanda.id}`,
        },
      })
      const decremento = await tx.producto.updateMany({
        where: { id: ingredienteId, stockActual: { gte: cantidad } },
        data: { stockActual: { decrement: cantidad } },
      })
      if (decremento.count === 0) {
        throw new Error(`Stock insuficiente para ${ingrediente.nombre} (venta concurrente)`)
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

    const consumoPorIngrediente = await resolverConsumoIngredientes(tx, [
      { productoId: input.productoId, cantidad: input.cantidad },
    ])
    const ingredientes = await tx.producto.findMany({
      where: { id: { in: [...consumoPorIngrediente.keys()] } },
    })
    const ingredientePorId = new Map(ingredientes.map((p) => [p.id, p]))

    for (const [ingredienteId, cantidad] of consumoPorIngrediente) {
      const ingrediente = ingredientePorId.get(ingredienteId)!
      if (ingrediente.stockActual < cantidad) {
        throw new Error(`Stock insuficiente para ${ingrediente.nombre}`)
      }
    }

    const item = await tx.comandaItem.create({
      data: {
        comandaId: input.comandaId,
        productoId: input.productoId,
        cantidad: input.cantidad,
        precioUnitarioCentavos: producto.precioCentavos,
      },
    })

    for (const [ingredienteId, cantidad] of consumoPorIngrediente) {
      const ingrediente = ingredientePorId.get(ingredienteId)!
      await tx.movimientoStock.create({
        data: {
          productoId: ingredienteId,
          usuarioId: input.usuarioId,
          tipo: "venta",
          cantidad: -cantidad,
          motivo: `Comanda ${input.comandaId}`,
        },
      })
      const decremento = await tx.producto.updateMany({
        where: { id: ingredienteId, stockActual: { gte: cantidad } },
        data: { stockActual: { decrement: cantidad } },
      })
      if (decremento.count === 0) {
        throw new Error(`Stock insuficiente para ${ingrediente.nombre} (venta concurrente)`)
      }
    }

    return item
  })
}

interface CancelarItemComandaInput {
  comandaId: string
  itemId: string
  usuarioId: string
}

export async function cancelarItemComanda(input: CancelarItemComandaInput) {
  return prisma.$transaction(async (tx) => {
    const comanda = await tx.comanda.findUniqueOrThrow({ where: { id: input.comandaId } })
    if (comanda.estado !== "abierta") {
      throw new Error("La comanda no está abierta")
    }

    const item = await tx.comandaItem.findUniqueOrThrow({ where: { id: input.itemId } })
    if (item.comandaId !== input.comandaId) {
      throw new Error("El item no pertenece a esta comanda")
    }

    // Recalcula lo mismo que se descontó al agregarlo (misma receta/envase
    // que agregarItemComanda) y lo devuelve al stock.
    const consumoPorIngrediente = await resolverConsumoIngredientes(tx, [
      { productoId: item.productoId, cantidad: item.cantidad },
    ])

    for (const [ingredienteId, cantidad] of consumoPorIngrediente) {
      await tx.movimientoStock.create({
        data: {
          productoId: ingredienteId,
          usuarioId: input.usuarioId,
          tipo: "ajuste",
          cantidad,
          motivo: `Cancelación de item en comanda ${input.comandaId}`,
        },
      })
      await tx.producto.update({
        where: { id: ingredienteId },
        data: { stockActual: { increment: cantidad } },
      })
    }

    await tx.comandaItem.delete({ where: { id: input.itemId } })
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
