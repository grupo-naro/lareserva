"use client"

import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import type { Producto } from "@prisma/client"
import { crearProductoAction } from "../actions"

interface RecetaRow {
  ingredienteId: string
  modo: "exacta" | "porcentaje"
  valor: string
}

const FILA_VACIA: RecetaRow = { ingredienteId: "", modo: "exacta", valor: "" }

export function ProductoForm({ productos }: { productos: Producto[] }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [esCompuesto, setEsCompuesto] = useState(false)
  const [unidad, setUnidad] = useState("unidad")
  const [receta, setReceta] = useState<RecetaRow[]>([{ ...FILA_VACIA }])
  const productoPorId = new Map(productos.map((p) => [p.id, p]))

  function agregarFila() {
    setReceta((prev) => [...prev, { ...FILA_VACIA }])
  }

  function quitarFila(index: number) {
    setReceta((prev) => prev.filter((_, i) => i !== index))
  }

  function actualizarFila(index: number, cambios: Partial<RecetaRow>) {
    setReceta((prev) => prev.map((fila, i) => (i === index ? { ...fila, ...cambios } : fila)))
  }

  function cantidadFinalMl(fila: RecetaRow): number | null {
    if (!fila.ingredienteId || !fila.valor) return null
    const valor = Number(fila.valor)
    if (valor <= 0) return null
    if (fila.modo === "exacta") return valor
    const ingrediente = productoPorId.get(fila.ingredienteId)
    if (!ingrediente?.contenidoPorEnvase) return null
    return Math.round((valor / 100) * ingrediente.contenidoPorEnvase)
  }

  function submit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      try {
        const recetaValida = receta
          .map((r) => ({ ingredienteId: r.ingredienteId, cantidad: cantidadFinalMl(r) }))
          .filter((r): r is { ingredienteId: string; cantidad: number } => r.cantidad !== null)

        if (esCompuesto && recetaValida.length === 0) {
          setError("Agregá al menos un ingrediente con cantidad")
          return
        }

        await crearProductoAction({
          nombre: String(formData.get("nombre")),
          codigoBarras: String(formData.get("codigoBarras") || "") || undefined,
          costoCentavos: Math.round(Number(formData.get("costo")) * 100),
          precioCentavos: Math.round(Number(formData.get("precio")) * 100),
          unidad,
          contenidoPorEnvase: formData.get("contenidoPorEnvase")
            ? Number(formData.get("contenidoPorEnvase"))
            : null,
          ...(esCompuesto
            ? { receta: recetaValida }
            : {
                stockActual: Number(formData.get("stockActual") || 0),
                stockMinimo: Number(formData.get("stockMinimo") || 0),
              }),
        })
        formRef.current?.reset()
        setEsCompuesto(false)
        setUnidad("unidad")
        setReceta([{ ...FILA_VACIA }])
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
      className="mb-6 rounded-xl border border-line bg-surface p-4"
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <input name="nombre" placeholder="Nombre" required className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action" />
        <input name="codigoBarras" placeholder="Código de barras (opcional)" className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action" />
        <input name="costo" type="number" step="0.01" placeholder="Costo" required className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action" />
        <input name="precio" type="number" step="0.01" placeholder="Precio de venta" required className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action" />
        <input
          name="unidad"
          placeholder="Unidad (unidad, ml, kg...)"
          value={unidad}
          onChange={(e) => setUnidad(e.target.value)}
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        {unidad !== "unidad" && (
          <input
            name="contenidoPorEnvase"
            type="number"
            placeholder={`${unidad} por envase (ej: 2500)`}
            className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
        )}
        {!esCompuesto && (
          <>
            <input name="stockActual" type="number" placeholder={`Stock inicial (en ${unidad})`} className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action" />
            <input name="stockMinimo" type="number" placeholder={`Stock mínimo (en ${unidad})`} className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action" />
          </>
        )}
      </div>
      {unidad !== "unidad" && (
        <p className="mt-1 text-xs text-ink-muted">
          Si cargás cuánto trae cada envase, después vas a poder registrar entradas y recetas en
          envases/porcentaje en vez de calcular {unidad} a mano.
        </p>
      )}

      <label className="mt-3 flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={esCompuesto}
          onChange={(e) => setEsCompuesto(e.target.checked)}
        />
        Es un producto compuesto (tiene receta de otros productos)
      </label>

      {esCompuesto && (
        <div className="mt-3 space-y-2 rounded-lg border border-line bg-canvas p-3">
          {receta.map((fila, index) => {
            const yaElegidos = new Set(
              receta.filter((_, i) => i !== index).map((r) => r.ingredienteId)
            )
            const ingrediente = productoPorId.get(fila.ingredienteId)
            const tieneEnvase = !!ingrediente?.contenidoPorEnvase
            const cantidadCalculada = cantidadFinalMl(fila)
            return (
              <div key={index}>
                <div className="flex gap-2">
                  <select
                    value={fila.ingredienteId}
                    onChange={(e) => actualizarFila(index, { ingredienteId: e.target.value, modo: "exacta", valor: "" })}
                    className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-action"
                  >
                    <option value="">Ingrediente...</option>
                    {productos
                      .filter((p) => !yaElegidos.has(p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.unidad})
                        </option>
                      ))}
                  </select>
                  {tieneEnvase && (
                    <select
                      value={fila.modo}
                      onChange={(e) => actualizarFila(index, { modo: e.target.value as RecetaRow["modo"], valor: "" })}
                      className="rounded-lg border border-line bg-surface px-2 py-2 text-sm text-ink outline-none focus:border-action"
                    >
                      <option value="exacta">{ingrediente!.unidad} exactos</option>
                      <option value="porcentaje">% de un envase</option>
                    </select>
                  )}
                  <input
                    type="number"
                    placeholder={fila.modo === "porcentaje" ? "% (ej: 70)" : "Cantidad"}
                    value={fila.valor}
                    onChange={(e) => actualizarFila(index, { valor: e.target.value })}
                    className="w-24 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-action"
                  />
                  <button
                    type="button"
                    onClick={() => quitarFila(index)}
                    disabled={receta.length === 1}
                    className="rounded-lg border border-line px-3 text-sm text-ink-muted hover:bg-surface disabled:opacity-40"
                  >
                    Quitar
                  </button>
                </div>
                {fila.modo === "porcentaje" && cantidadCalculada !== null && (
                  <p className="mt-1 text-xs text-ink-muted">= {cantidadCalculada} {ingrediente!.unidad}</p>
                )}
              </div>
            )
          })}
          <button
            type="button"
            onClick={agregarFila}
            className="text-sm font-medium text-action hover:text-action-hover"
          >
            + Agregar ingrediente
          </button>
        </div>
      )}

      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          {isPending ? "Guardando..." : "Agregar producto"}
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    </form>
  )
}
