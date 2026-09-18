import {
  listProductos,
  listProductosStockBajo,
  listRecetasPorProducto,
} from "@/features/productos/service"
import { ProductoList } from "@/features/productos/components/ProductoList"
import { ProductoForm } from "@/features/productos/components/ProductoForm"
import { AppShell } from "@/features/shell/AppShell"

export default async function AdminProductosPage() {
  const [productos, stockBajo, recetasPorProducto] = await Promise.all([
    listProductos(),
    listProductosStockBajo(),
    listRecetasPorProducto(),
  ])

  return (
    <AppShell requireRole="admin">
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Catálogo de productos</h1>
      {stockBajo.length > 0 && (
        <div className="mb-4 rounded-lg border border-warn-border bg-warn-bg p-3 text-sm text-warn-text">
          Stock bajo: {stockBajo.map((p) => p.nombre).join(", ")}
        </div>
      )}
      <ProductoForm productos={productos} />
      <ProductoList
        productos={productos}
        stockBajoIds={new Set(stockBajo.map((p) => p.id))}
        recetasPorProducto={recetasPorProducto}
      />
    </AppShell>
  )
}
