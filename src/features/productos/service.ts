import { prisma } from "@/lib/prisma"

export interface CrearProductoInput {
  nombre: string
  categoriaId: string
  codigoBarras?: string
  costoCentavos: number
  precioCentavos: number
  stockActual?: number
  stockMinimo?: number
}

export interface ActualizarProductoInput {
  nombre?: string
  categoriaId?: string
  codigoBarras?: string
  costoCentavos?: number
  precioCentavos?: number
  stockMinimo?: number
  activo?: boolean
}

export function crearProducto(input: CrearProductoInput) {
  return prisma.producto.create({
    data: {
      nombre: input.nombre,
      categoriaId: input.categoriaId,
      codigoBarras: input.codigoBarras,
      costoCentavos: input.costoCentavos,
      precioCentavos: input.precioCentavos,
      stockActual: input.stockActual ?? 0,
      stockMinimo: input.stockMinimo ?? 0,
    },
  })
}

export function actualizarProducto(id: string, input: ActualizarProductoInput) {
  return prisma.producto.update({ where: { id }, data: input })
}

export function listProductos() {
  return prisma.producto.findMany({
    where: { activo: true },
    orderBy: { nombre: "asc" },
  })
}

export async function listProductosStockBajo() {
  const productos = await prisma.producto.findMany({
    where: { activo: true },
    orderBy: { nombre: "asc" },
  })
  return productos.filter((p) => p.stockActual < p.stockMinimo)
}
