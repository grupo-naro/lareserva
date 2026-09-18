"use client"

import { useState } from "react"
import type { Producto } from "@prisma/client"
import { ProductoDetalleModal } from "./ProductoDetalleModal"
import type { RecetaItemConIngrediente } from "../service"
import { formatCentavos } from "@/lib/format"

export function ProductoList({
  productos,
  stockBajoIds,
  recetasPorProducto,
}: {
  productos: Producto[]
  stockBajoIds: Set<string>
  recetasPorProducto: Record<string, RecetaItemConIngrediente[]>
}) {
  const [busqueda, setBusqueda] = useState("")
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null)

  const filtrados = productos.filter((p) => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return true
    return p.nombre.toLowerCase().includes(q) || (p.codigoBarras ?? "").toLowerCase().includes(q)
  })

  return (
    <div>
      <input
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar producto..."
        className="mb-3 w-full max-w-sm rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
      />

      <table className="w-full overflow-hidden rounded-xl border border-line bg-surface text-sm">
        <thead>
          <tr className="border-b border-line bg-canvas text-left text-ink-muted">
            <th className="p-3 font-medium">Nombre</th>
            <th className="p-3 font-medium">Precio</th>
            <th className="p-3 font-medium">Stock</th>
            <th className="p-3 font-medium">Mínimo</th>
          </tr>
        </thead>
        <tbody>
          {filtrados.map((p) => {
            const esCompuesto = (recetasPorProducto[p.id]?.length ?? 0) > 0
            return (
              <tr
                key={p.id}
                onClick={() => setSeleccionado(p)}
                className={`cursor-pointer border-b border-line last:border-0 hover:bg-canvas ${stockBajoIds.has(p.id) ? "bg-warn-bg" : ""}`}
              >
                <td className="p-3 text-ink">
                  {p.nombre}
                  {esCompuesto && (
                    <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted">
                      Receta
                    </span>
                  )}
                </td>
                <td className="p-3 font-medium tabular-nums text-ink">{formatCentavos(p.precioCentavos)}</td>
                <td className="p-3 tabular-nums text-ink">{esCompuesto ? "—" : `${p.stockActual} ${p.unidad}`}</td>
                <td className="p-3 tabular-nums text-ink-muted">{esCompuesto ? "—" : p.stockMinimo}</td>
              </tr>
            )
          })}
          {filtrados.length === 0 && (
            <tr>
              <td colSpan={4} className="p-3 text-center text-ink-muted">
                Sin resultados
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {seleccionado && (
        <ProductoDetalleModal
          producto={seleccionado}
          receta={recetasPorProducto[seleccionado.id] ?? []}
          onClose={() => setSeleccionado(null)}
        />
      )}
    </div>
  )
}
