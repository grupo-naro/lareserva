"use client"

import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import type { Categoria } from "@prisma/client"
import { crearProductoAction } from "../actions"

export function ProductoForm({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function submit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      try {
        await crearProductoAction({
          nombre: String(formData.get("nombre")),
          categoriaId: String(formData.get("categoriaId")),
          codigoBarras: String(formData.get("codigoBarras") || "") || undefined,
          costoCentavos: Math.round(Number(formData.get("costo")) * 100),
          precioCentavos: Math.round(Number(formData.get("precio")) * 100),
          stockActual: Number(formData.get("stockActual") || 0),
          stockMinimo: Number(formData.get("stockMinimo") || 0),
        })
        formRef.current?.reset()
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el producto")
      }
    })
  }

  return (
    <form
      ref={formRef}
      action={submit}
      className="mb-6 grid grid-cols-2 gap-3 rounded-lg border bg-white p-4 md:grid-cols-4"
    >
      <input name="nombre" placeholder="Nombre" required className="rounded border px-3 py-2" />
      <select name="categoriaId" required className="rounded border px-3 py-2">
        <option value="">Categoría...</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </select>
      <input name="codigoBarras" placeholder="Código de barras (opcional)" className="rounded border px-3 py-2" />
      <input name="costo" type="number" step="0.01" placeholder="Costo" required className="rounded border px-3 py-2" />
      <input name="precio" type="number" step="0.01" placeholder="Precio de venta" required className="rounded border px-3 py-2" />
      <input name="stockActual" type="number" placeholder="Stock inicial" className="rounded border px-3 py-2" />
      <input name="stockMinimo" type="number" placeholder="Stock mínimo" className="rounded border px-3 py-2" />
      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-neutral-900 px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Guardando..." : "Agregar producto"}
      </button>
      {error && <p className="col-span-full text-sm text-red-600">{error}</p>}
    </form>
  )
}
