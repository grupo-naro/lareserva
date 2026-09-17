import { listProductos } from "@/features/productos/service"
import { PosGrid } from "@/features/comandas/components/PosGrid"

export default async function PosPage() {
  const productos = await listProductos()
  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Venta directa</h1>
      <PosGrid productos={productos} />
    </div>
  )
}
