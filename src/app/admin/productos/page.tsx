import { listProductos, listProductosStockBajo } from "@/features/productos/service"
import { prisma } from "@/lib/prisma"
import { ProductoList } from "@/features/productos/components/ProductoList"
import { ProductoForm } from "@/features/productos/components/ProductoForm"
import { StockMovimientoForm } from "@/features/productos/components/StockMovimientoForm"

export default async function AdminProductosPage() {
  const [productos, stockBajo, categorias] = await Promise.all([
    listProductos(),
    listProductosStockBajo(),
    prisma.categoria.findMany({ orderBy: { nombre: "asc" } }),
  ])

  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Catálogo de productos</h1>
      {stockBajo.length > 0 && (
        <div className="mb-4 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-800">
          Stock bajo: {stockBajo.map((p) => p.nombre).join(", ")}
        </div>
      )}
      <ProductoForm categorias={categorias} />
      <ProductoList productos={productos} stockBajoIds={new Set(stockBajo.map((p) => p.id))} />
      <StockMovimientoForm productos={productos} />
    </div>
  )
}
