"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Producto } from "@prisma/client"
import { actualizarProductoAction } from "../actions"
import { registrarEntradaStockAction, registrarAjusteStockAction } from "@/features/stock/actions"
import type { RecetaItemConIngrediente } from "../service"

export function ProductoDetalleModal({
  producto,
  receta,
  onClose,
}: {
  producto: Producto
  receta: RecetaItemConIngrediente[]
  onClose: () => void
}) {
  const router = useRouter()
  const esCompuesto = receta.length > 0
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [nombre, setNombre] = useState(producto.nombre)
  const [codigoBarras, setCodigoBarras] = useState(producto.codigoBarras ?? "")
  const [costo, setCosto] = useState((producto.costoCentavos / 100).toString())
  const [precio, setPrecio] = useState((producto.precioCentavos / 100).toString())
  const [unidad, setUnidad] = useState(producto.unidad)
  const [contenidoPorEnvase, setContenidoPorEnvase] = useState(
    producto.contenidoPorEnvase?.toString() ?? ""
  )
  const [stockMinimo, setStockMinimo] = useState(producto.stockMinimo.toString())

  const [tipoMovimiento, setTipoMovimiento] = useState<"entrada" | "ajuste">("entrada")
  const [modoCantidad, setModoCantidad] = useState<"unidad" | "envase">(
    producto.contenidoPorEnvase ? "envase" : "unidad"
  )
  const [cantidadMovimiento, setCantidadMovimiento] = useState("")
  const [motivoMovimiento, setMotivoMovimiento] = useState("")

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [onClose])

  function guardarCambios() {
    setError(null)
    startTransition(async () => {
      try {
        await actualizarProductoAction(producto.id, {
          nombre,
          codigoBarras: codigoBarras || undefined,
          costoCentavos: Math.round(Number(costo) * 100),
          precioCentavos: Math.round(Number(precio) * 100),
          unidad,
          contenidoPorEnvase: contenidoPorEnvase ? Number(contenidoPorEnvase) : null,
          ...(esCompuesto ? {} : { stockMinimo: Number(stockMinimo) }),
        })
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al guardar los cambios")
      }
    })
  }

  function cantidadMovimientoEnUnidad(): number {
    const valor = Number(cantidadMovimiento)
    if (modoCantidad === "envase" && producto.contenidoPorEnvase) {
      return Math.round(valor * producto.contenidoPorEnvase)
    }
    return valor
  }

  function registrarMovimiento() {
    setError(null)
    const cantidadNum = cantidadMovimientoEnUnidad()
    startTransition(async () => {
      try {
        if (tipoMovimiento === "entrada") {
          await registrarEntradaStockAction({ productoId: producto.id, cantidad: cantidadNum, motivo: motivoMovimiento })
        } else {
          await registrarAjusteStockAction({ productoId: producto.id, cantidad: cantidadNum, motivo: motivoMovimiento })
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar el movimiento")
      }
    })
  }

  function eliminarProducto() {
    if (!window.confirm(`¿Eliminar "${producto.nombre}"? No vas a poder venderlo más, pero su historial de ventas queda intacto.`)) {
      return
    }
    setError(null)
    startTransition(async () => {
      try {
        await actualizarProductoAction(producto.id, { activo: false })
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al eliminar el producto")
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-line bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Editar producto</p>
          {esCompuesto && (
            <span className="rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted">Receta</span>
          )}
        </div>

        <div className="mb-4 space-y-2">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <input
            value={codigoBarras}
            onChange={(e) => setCodigoBarras(e.target.value)}
            placeholder="Código de barras (opcional)"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              value={costo}
              onChange={(e) => setCosto(e.target.value)}
              placeholder="Costo"
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
            />
            <input
              type="number"
              step="0.01"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              placeholder="Precio de venta"
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
            />
          </div>
          {!esCompuesto && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={unidad}
                  onChange={(e) => setUnidad(e.target.value)}
                  placeholder="Unidad"
                  className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
                />
                <input
                  type="number"
                  value={stockMinimo}
                  onChange={(e) => setStockMinimo(e.target.value)}
                  placeholder="Stock mínimo"
                  className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
                />
              </div>
              {unidad !== "unidad" && (
                <input
                  type="number"
                  value={contenidoPorEnvase}
                  onChange={(e) => setContenidoPorEnvase(e.target.value)}
                  placeholder={`${unidad} por envase (ej: 2500)`}
                  className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
                />
              )}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={guardarCambios}
          disabled={isPending}
          className="mb-4 w-full rounded-lg bg-ink py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          Guardar cambios
        </button>

        {esCompuesto ? (
          <div className="mb-4 rounded-lg border border-line bg-canvas p-3">
            <p className="mb-1 text-sm font-medium text-ink">Receta</p>
            <ul className="text-sm text-ink-muted">
              {receta.map((r) => (
                <li key={r.ingredienteId}>
                  {r.cantidad} {r.ingredienteUnidad} de {r.ingredienteNombre}
                  {r.ingredienteContenidoPorEnvase
                    ? ` (${Math.round((r.cantidad / r.ingredienteContenidoPorEnvase) * 100)}% de un envase)`
                    : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="mb-4 rounded-lg border border-line bg-canvas p-3">
            <p className="mb-2 text-sm font-medium text-ink">
              Movimiento de stock (actual: {producto.stockActual} {producto.unidad})
            </p>
            <div className="mb-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipoMovimiento("entrada")}
                className={
                  tipoMovimiento === "entrada"
                    ? "rounded-lg border border-action bg-action/10 py-2 text-sm font-medium text-action"
                    : "rounded-lg border border-line py-2 text-sm text-ink-muted hover:border-action"
                }
              >
                Entrada
              </button>
              <button
                type="button"
                onClick={() => setTipoMovimiento("ajuste")}
                className={
                  tipoMovimiento === "ajuste"
                    ? "rounded-lg border border-action bg-action/10 py-2 text-sm font-medium text-action"
                    : "rounded-lg border border-line py-2 text-sm text-ink-muted hover:border-action"
                }
              >
                Ajuste
              </button>
            </div>

            {producto.contenidoPorEnvase && (
              <div className="mb-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModoCantidad("envase")}
                  className={
                    modoCantidad === "envase"
                      ? "rounded-lg border border-action bg-action/10 py-1.5 text-xs font-medium text-action"
                      : "rounded-lg border border-line py-1.5 text-xs text-ink-muted hover:border-action"
                  }
                >
                  En envases
                </button>
                <button
                  type="button"
                  onClick={() => setModoCantidad("unidad")}
                  className={
                    modoCantidad === "unidad"
                      ? "rounded-lg border border-action bg-action/10 py-1.5 text-xs font-medium text-action"
                      : "rounded-lg border border-line py-1.5 text-xs text-ink-muted hover:border-action"
                  }
                >
                  En {producto.unidad}
                </button>
              </div>
            )}

            <input
              type="number"
              placeholder={
                modoCantidad === "envase"
                  ? tipoMovimiento === "entrada"
                    ? "Cantidad de envases"
                    : "Envases (ej: -1)"
                  : tipoMovimiento === "entrada"
                    ? `Cantidad de ${producto.unidad} a sumar`
                    : `Cantidad en ${producto.unidad} (ej: -300)`
              }
              value={cantidadMovimiento}
              onChange={(e) => setCantidadMovimiento(e.target.value)}
              className="mb-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
            />
            {modoCantidad === "envase" && cantidadMovimiento && (
              <p className="mb-2 text-xs text-ink-muted">
                = {cantidadMovimientoEnUnidad()} {producto.unidad}
              </p>
            )}
            <input
              placeholder="Motivo"
              value={motivoMovimiento}
              onChange={(e) => setMotivoMovimiento(e.target.value)}
              className="mb-2 mt-2 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
            />
            <button
              type="button"
              onClick={registrarMovimiento}
              disabled={isPending || !cantidadMovimiento}
              className="w-full rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
            >
              Registrar movimiento
            </button>
          </div>
        )}

        {error && <p className="mb-3 text-sm text-danger">{error}</p>}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-line py-2 text-sm font-medium text-ink hover:bg-canvas"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={eliminarProducto}
            disabled={isPending}
            className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
          >
            Eliminar producto
          </button>
        </div>
      </div>
    </div>
  )
}
