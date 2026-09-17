"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import type { Producto } from "@prisma/client"
import { registrarEntradaStockAction, registrarAjusteStockAction } from "@/features/stock/actions"

export function StockMovimientoForm({ productos }: { productos: Producto[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [productoId, setProductoId] = useState("")
  const [tipo, setTipo] = useState<"entrada" | "ajuste">("entrada")
  const [cantidad, setCantidad] = useState("")
  const [motivo, setMotivo] = useState("")

  function registrar() {
    setError(null)
    const cantidadNum = Number(cantidad)
    startTransition(async () => {
      try {
        if (tipo === "entrada") {
          await registrarEntradaStockAction({ productoId, cantidad: cantidadNum, motivo })
        } else {
          await registrarAjusteStockAction({ productoId, cantidad: cantidadNum, motivo })
        }
        setCantidad("")
        setMotivo("")
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar el movimiento")
      }
    })
  }

  return (
    <div className="mt-6 max-w-lg rounded-lg border bg-white p-4">
      <h2 className="mb-2 font-semibold">Movimiento de stock</h2>
      <div className="grid grid-cols-2 gap-3">
        <select
          value={productoId}
          onChange={(e) => setProductoId(e.target.value)}
          className="col-span-2 rounded border px-3 py-2"
        >
          <option value="">Producto...</option>
          {productos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} (stock: {p.stockActual})
            </option>
          ))}
        </select>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as "entrada" | "ajuste")}
          className="rounded border px-3 py-2"
        >
          <option value="entrada">Entrada (reposición)</option>
          <option value="ajuste">Ajuste (merma/rotura, puede ser negativo)</option>
        </select>
        <input
          type="number"
          placeholder={tipo === "entrada" ? "Cantidad a sumar" : "Cantidad (ej: -3)"}
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
          className="rounded border px-3 py-2"
        />
        <input
          placeholder="Motivo"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className="col-span-2 rounded border px-3 py-2"
        />
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <button
        onClick={registrar}
        disabled={isPending || !productoId || !cantidad}
        className="mt-3 w-full rounded bg-neutral-900 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Registrando..." : "Registrar movimiento"}
      </button>
    </div>
  )
}
