import { listProductos } from "@/features/productos/service"
import { PosGrid } from "@/features/comandas/components/PosGrid"
import { AppShell } from "@/features/shell/AppShell"

export default async function PosPage() {
  const productos = await listProductos()
  return (
    <AppShell>
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Venta directa</h1>
      <PosGrid productos={productos} />
    </AppShell>
  )
}
