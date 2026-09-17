import { prisma } from "@/lib/prisma"

interface EntradaStockInput {
  productoId: string
  cantidad: number
  motivo?: string
  usuarioId: string
}

interface AjusteStockInput {
  productoId: string
  cantidad: number
  motivo: string
  usuarioId: string
}

export async function registrarEntradaStock(input: EntradaStockInput) {
  if (input.cantidad <= 0) {
    throw new Error("La cantidad de una entrada debe ser positiva")
  }

  return prisma.$transaction(async (tx) => {
    await tx.movimientoStock.create({
      data: {
        productoId: input.productoId,
        usuarioId: input.usuarioId,
        tipo: "entrada",
        cantidad: input.cantidad,
        motivo: input.motivo,
      },
    })
    return tx.producto.update({
      where: { id: input.productoId },
      data: { stockActual: { increment: input.cantidad } },
    })
  })
}

export async function registrarAjusteStock(input: AjusteStockInput) {
  if (input.cantidad === 0) {
    throw new Error("La cantidad de un ajuste no puede ser cero")
  }
  if (!input.motivo.trim()) {
    throw new Error("Todo ajuste de stock requiere un motivo")
  }

  return prisma.$transaction(async (tx) => {
    await tx.movimientoStock.create({
      data: {
        productoId: input.productoId,
        usuarioId: input.usuarioId,
        tipo: "ajuste",
        cantidad: input.cantidad,
        motivo: input.motivo,
      },
    })
    return tx.producto.update({
      where: { id: input.productoId },
      data: { stockActual: { increment: input.cantidad } },
    })
  })
}
