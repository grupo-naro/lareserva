import { prisma } from "@/lib/prisma"

export interface RecetaItemInput {
  ingredienteId: string
  cantidad: number
}

export interface CrearProductoInput {
  nombre: string
  codigoBarras?: string
  costoCentavos: number
  precioCentavos: number
  stockActual?: number
  stockMinimo?: number
  unidad?: string
  contenidoPorEnvase?: number | null
  receta?: RecetaItemInput[]
}

export interface ActualizarProductoInput {
  nombre?: string
  codigoBarras?: string
  costoCentavos?: number
  precioCentavos?: number
  stockMinimo?: number
  unidad?: string
  contenidoPorEnvase?: number | null
  activo?: boolean
}

export function crearProducto(input: CrearProductoInput) {
  return prisma.$transaction(async (tx) => {
    const producto = await tx.producto.create({
      data: {
        nombre: input.nombre,
        codigoBarras: input.codigoBarras,
        costoCentavos: input.costoCentavos,
        precioCentavos: input.precioCentavos,
        stockActual: input.stockActual ?? 0,
        stockMinimo: input.stockMinimo ?? 0,
        unidad: input.unidad ?? "unidad",
        contenidoPorEnvase: input.contenidoPorEnvase ?? null,
      },
    })

    if (input.receta && input.receta.length > 0) {
      await tx.recetaItem.createMany({
        data: input.receta.map((r) => ({
          productoId: producto.id,
          ingredienteId: r.ingredienteId,
          cantidad: r.cantidad,
        })),
      })
    }

    return producto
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

// Productos compuestos (con receta) no tienen stock propio significativo —
// su disponibilidad depende del stock de sus ingredientes, que ya tienen su
// propia alerta. Se excluyen acá para no mostrar falsos "stock bajo".
export async function listProductosCompuestosIds(): Promise<Set<string>> {
  const recetas = await prisma.recetaItem.findMany({ select: { productoId: true } })
  return new Set(recetas.map((r) => r.productoId))
}

export interface RecetaItemConIngrediente {
  ingredienteId: string
  ingredienteNombre: string
  ingredienteUnidad: string
  ingredienteContenidoPorEnvase: number | null
  cantidad: number
}

export async function listRecetasPorProducto(): Promise<Record<string, RecetaItemConIngrediente[]>> {
  const items = await prisma.recetaItem.findMany({
    include: { ingrediente: { select: { nombre: true, unidad: true, contenidoPorEnvase: true } } },
  })
  const resultado: Record<string, RecetaItemConIngrediente[]> = {}
  for (const item of items) {
    const lista = resultado[item.productoId] ?? []
    lista.push({
      ingredienteId: item.ingredienteId,
      ingredienteNombre: item.ingrediente.nombre,
      ingredienteUnidad: item.ingrediente.unidad,
      ingredienteContenidoPorEnvase: item.ingrediente.contenidoPorEnvase,
      cantidad: item.cantidad,
    })
    resultado[item.productoId] = lista
  }
  return resultado
}

export async function listProductosStockBajo() {
  const [productos, compuestoIds] = await Promise.all([
    prisma.producto.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
    }),
    listProductosCompuestosIds(),
  ])
  return productos.filter((p) => !compuestoIds.has(p.id) && p.stockActual < p.stockMinimo)
}
