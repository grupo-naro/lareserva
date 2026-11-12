"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio, MedioPago } from "@prisma/client"
import { formatCentavos } from "@/lib/format"
import type { ConfigCanchasData } from "../config"
import type { EstadoPago, ReservaCancha } from "../service"
import {
  cancelarAlquilerAction,
  cancelarReservaCanchaAction,
  crearAlquilerAction,
  registrarPagoReservaAction,
} from "../actions"
import { cancelarEventoAction } from "@/features/agenda/actions"

export type ModalAlquiler =
  | { tipo: "nueva"; espacioId: string; hora: number }
  | { tipo: "detalle"; reserva: ReservaCancha }

const ETIQUETA_ESTADO_PAGO: Record<EstadoPago, string> = {
  sin_sena: "Sin seña",
  senada: "Señada",
  pagada: "Pagada",
}

const CLASE_ESTADO_PAGO: Record<EstadoPago, string> = {
  sin_sena: "bg-danger text-white",
  senada: "bg-warn-border text-warn-text",
  pagada: "bg-action text-white",
}

const ETIQUETA_MEDIO: Record<MedioPago, string> = { efectivo: "Efectivo", transferencia: "Transferencia" }

export function BadgeEstadoPago({ estado }: { estado: EstadoPago }) {
  return (
    <span className={`inline-block shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${CLASE_ESTADO_PAGO[estado]}`}>
      {ETIQUETA_ESTADO_PAGO[estado]}
    </span>
  )
}

export function formatHora(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function aPesos(centavos: number) {
  return String(centavos / 100)
}

function aCentavos(pesos: string) {
  return Math.round(Number(pesos) * 100)
}

function montoValido(pesos: string) {
  return pesos.trim() !== "" && Number.isFinite(Number(pesos))
}

const INPUT =
  "w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
const BOTON_SECUNDARIO =
  "flex-1 rounded-lg border border-line py-2 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50"
const BOTON_PRIMARIO =
  "flex-1 rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"

function Marco({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    function alPresionar(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", alPresionar)
    return () => window.removeEventListener("keydown", alPresionar)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-sm font-semibold text-ink">{titulo}</p>
        {children}
      </div>
    </div>
  )
}

function SelectorMedio({ value, onChange }: { value: MedioPago; onChange: (m: MedioPago) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as MedioPago)} className={`${INPUT} bg-surface`}>
      <option value="efectivo">{ETIQUETA_MEDIO.efectivo}</option>
      <option value="transferencia">{ETIQUETA_MEDIO.transferencia}</option>
    </select>
  )
}

export function AlquilerModal({
  modal,
  fecha,
  config,
  seis,
  nueve,
  reservas,
  onClose,
}: {
  modal: ModalAlquiler
  fecha: string
  config: ConfigCanchasData
  seis: Espacio[]
  nueve: Espacio | null
  reservas: ReservaCancha[]
  onClose: () => void
}) {
  if (modal.tipo === "nueva") {
    return (
      <NuevoAlquiler
        espacioId={modal.espacioId}
        hora={modal.hora}
        fecha={fecha}
        config={config}
        seis={seis}
        nueve={nueve}
        reservas={reservas}
        onClose={onClose}
      />
    )
  }
  if (modal.reserva.tipo === "alquiler_cancha") {
    // La key fuerza a remontar cuando entra un pago: el monto prellenado
    // vuelve a ser el saldo nuevo.
    return (
      <DetalleAlquiler
        key={`${modal.reserva.id}-${modal.reserva.pagadoCentavos}`}
        reserva={modal.reserva}
        onClose={onClose}
      />
    )
  }
  return <InfoReserva reserva={modal.reserva} onClose={onClose} />
}

function NuevoAlquiler({
  espacioId,
  hora,
  fecha,
  config,
  seis,
  nueve,
  reservas,
  onClose,
}: {
  espacioId: string
  hora: number
  fecha: string
  config: ConfigCanchasData
  seis: Espacio[]
  nueve: Espacio | null
  reservas: ReservaCancha[]
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const inicio = new Date(`${fecha}T00:00:00`)
  inicio.setHours(hora, 0, 0, 0)
  const fin = new Date(inicio.getTime() + 3600000)

  // La 9 ocupa toda la cancha: no se puede si alguna de 6 ya está tomada en esa hora.
  const algunaSeisOcupada = reservas.some(
    (r) => r.espacio.tipoCancha === "seis" && r.fechaInicio < fin && r.fechaFin > inicio
  )

  const [canchaId, setCanchaId] = useState(espacioId)
  const esNueve = nueve !== null && canchaId === nueve.id
  const cancha = esNueve ? nueve : seis.find((c) => c.id === canchaId)

  const [clienteNombre, setClienteNombre] = useState("")
  const [clienteTelefono, setClienteTelefono] = useState("")
  const [notas, setNotas] = useState("")
  const [precio, setPrecio] = useState(aPesos(config.precioSeisCentavos))

  const [creada, setCreada] = useState<{ id: string; precioCentavos: number } | null>(null)
  const [montoSena, setMontoSena] = useState("")
  const [medioPago, setMedioPago] = useState<MedioPago>("efectivo")

  function elegirNueve(nuevaEsNueve: boolean) {
    setCanchaId(nuevaEsNueve && nueve ? nueve.id : espacioId)
    setPrecio(aPesos(nuevaEsNueve ? config.precioNueveCentavos : config.precioSeisCentavos))
  }

  const precioOk = montoValido(precio) && Number(precio) >= 0
  const puedeGuardar = !isPending && clienteNombre.trim() !== "" && precioOk

  function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!puedeGuardar) return
    setError(null)
    startTransition(async () => {
      try {
        const precioCentavos = aCentavos(precio)
        const resultado = await crearAlquilerAction({
          espacioId: canchaId,
          fechaInicio: inicio,
          clienteNombre,
          clienteTelefono: clienteTelefono || undefined,
          notas: notas || undefined,
          precioCentavos,
        })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        if (precioCentavos <= 0) {
          onClose()
          return
        }
        setCreada({ id: resultado.data.id, precioCentavos })
        setMontoSena(aPesos(Math.min(config.senaSugeridaCentavos, precioCentavos)))
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el alquiler")
      }
    })
  }

  function registrarSena() {
    if (!creada) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await registrarPagoReservaAction({
          reservaId: creada.id,
          medioPago,
          montoCentavos: aCentavos(montoSena),
        })
        if (!resultado.ok) {
          // La reserva ya quedó creada: solo informamos el error del cobro.
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar la seña")
      }
    })
  }

  const horario = `${formatHora(inicio)} a ${formatHora(fin)}`

  if (creada) {
    return (
      <Marco titulo="Alquiler reservado" onClose={onClose}>
        <p className="mb-3 text-sm text-ink">
          {cancha?.nombre} — {horario} para <span className="font-medium">{clienteNombre}</span>.
        </p>
        <p className="mb-2 text-xs font-medium text-ink-muted">¿Registrar la seña ahora?</p>
        <div className="mb-4 grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={montoSena}
            onChange={(e) => setMontoSena(e.target.value)}
            placeholder="Monto"
            className={INPUT}
          />
          <SelectorMedio value={medioPago} onChange={setMedioPago} />
        </div>

        {error && <p className="mb-3 text-sm text-danger">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={isPending} className={BOTON_SECUNDARIO}>
            Ahora no
          </button>
          <button
            type="button"
            onClick={registrarSena}
            disabled={isPending || !montoValido(montoSena) || Number(montoSena) <= 0}
            className={BOTON_PRIMARIO}
          >
            Registrar seña
          </button>
        </div>
      </Marco>
    )
  }

  return (
    <Marco titulo="Nuevo alquiler" onClose={onClose}>
      <form onSubmit={guardar}>
        <p className="mb-3 text-sm text-ink">
          {cancha?.nombre} — {fecha}, {horario}
        </p>

        {nueve && (
          <label
            className={`mb-3 flex items-center gap-2 text-sm ${algunaSeisOcupada ? "text-ink-muted" : "text-ink"}`}
          >
            <input
              type="checkbox"
              checked={esNueve}
              onChange={(e) => elegirNueve(e.target.checked)}
              disabled={algunaSeisOcupada}
              className="accent-action"
            />
            Cancha 9 (entera)
            {algunaSeisOcupada && <span className="text-xs">— hay una de 6 ocupada a esta hora</span>}
          </label>
        )}

        <div className="mb-4 space-y-2">
          <input
            autoFocus
            value={clienteNombre}
            onChange={(e) => setClienteNombre(e.target.value)}
            placeholder="Nombre del cliente"
            className={INPUT}
          />
          <input
            value={clienteTelefono}
            onChange={(e) => setClienteTelefono(e.target.value)}
            placeholder="Teléfono (opcional)"
            className={INPUT}
          />
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Notas (opcional)"
            rows={2}
            className={INPUT}
          />
          <label className="block text-xs font-medium text-ink-muted">
            Precio ($)
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              className={`${INPUT} mt-1`}
            />
          </label>
        </div>

        {error && <p className="mb-3 text-sm text-danger">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={BOTON_SECUNDARIO}>
            Cerrar
          </button>
          <button type="submit" disabled={!puedeGuardar} className={BOTON_PRIMARIO}>
            Reservar
          </button>
        </div>
      </form>
    </Marco>
  )
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <dt className="text-ink-muted">{etiqueta}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  )
}

function DetalleAlquiler({ reserva, onClose }: { reserva: ReservaCancha; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const precio = reserva.precioCentavos ?? 0
  const saldo = Math.max(precio - reserva.pagadoCentavos, 0)
  const [monto, setMonto] = useState(aPesos(saldo))
  const [medioPago, setMedioPago] = useState<MedioPago>("efectivo")

  function registrarPago() {
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await registrarPagoReservaAction({
          reservaId: reserva.id,
          medioPago,
          montoCentavos: aCentavos(monto),
        })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar el pago")
      }
    })
  }

  function cancelar() {
    if (!window.confirm(`¿Cancelar el alquiler de "${reserva.clienteNombre}"?`)) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await cancelarAlquilerAction(reserva.id)
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar el alquiler")
      }
    })
  }

  return (
    <Marco titulo="Detalle del alquiler" onClose={onClose}>
      <dl className="mb-4 space-y-1">
        <Dato etiqueta="Cliente">{reserva.clienteNombre}</Dato>
        {reserva.clienteTelefono && <Dato etiqueta="Teléfono">{reserva.clienteTelefono}</Dato>}
        <Dato etiqueta="Cancha">{reserva.espacio.nombre}</Dato>
        <Dato etiqueta="Horario">
          {formatHora(reserva.fechaInicio)} a {formatHora(reserva.fechaFin)}
        </Dato>
        {reserva.notas && <Dato etiqueta="Notas">{reserva.notas}</Dato>}
        <Dato etiqueta="Precio">{formatCentavos(precio)}</Dato>
        {reserva.estadoPago && (
          <Dato etiqueta="Estado">
            <BadgeEstadoPago estado={reserva.estadoPago} />
          </Dato>
        )}
      </dl>

      <div className="mb-4 rounded-lg border border-line bg-canvas p-3">
        <p className="mb-1 text-xs font-medium text-ink-muted">Pagos</p>
        {reserva.pagos.length === 0 ? (
          <p className="text-sm text-ink-muted">Todavía no hay pagos.</p>
        ) : (
          <ul className="space-y-0.5">
            {reserva.pagos.map((pago) => (
              <li key={pago.id} className="flex justify-between text-sm text-ink">
                <span>
                  {new Date(pago.fecha).toLocaleDateString("es-AR")} {formatHora(new Date(pago.fecha))} —{" "}
                  {ETIQUETA_MEDIO[pago.medioPago]}
                </span>
                <span>{formatCentavos(pago.montoCentavos)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 flex justify-between border-t border-line pt-2 text-sm font-medium text-ink">
          <span>Saldo</span>
          <span>{formatCentavos(saldo)}</span>
        </p>
      </div>

      {saldo > 0 && (
        <div className="mb-4">
          <div className="mb-2 grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="Monto"
              className={INPUT}
            />
            <SelectorMedio value={medioPago} onChange={setMedioPago} />
          </div>
          <button
            type="button"
            onClick={registrarPago}
            disabled={isPending || !montoValido(monto) || Number(monto) <= 0}
            className={`${BOTON_PRIMARIO} w-full`}
          >
            Registrar pago
          </button>
        </div>
      )}

      {error && <p className="mb-3 text-sm text-danger">{error}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={onClose} className={BOTON_SECUNDARIO}>
          Cerrar
        </button>
        <button
          type="button"
          onClick={cancelar}
          disabled={isPending}
          className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
        >
          Cancelar reserva
        </button>
      </div>
    </Marco>
  )
}

function InfoReserva({ reserva, onClose }: { reserva: ReservaCancha; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const evento = reserva.evento

  function cancelar() {
    const pregunta = evento
      ? `¿Cancelar el evento "${evento.nombre}"? Se cancelan TODOS sus espacios, no solo esta cancha.`
      : `¿Cancelar la reserva de "${reserva.clienteNombre}"?`
    if (!window.confirm(pregunta)) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = evento
          ? await cancelarEventoAction(evento.id)
          : await cancelarReservaCanchaAction(reserva.id)
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar")
      }
    })
  }

  return (
    <Marco titulo={evento ? "Detalle del evento" : "Detalle de la reserva"} onClose={onClose}>
      <dl className="mb-4 space-y-1">
        {evento && <Dato etiqueta="Evento">{evento.nombre}</Dato>}
        <Dato etiqueta="Nombre">{reserva.clienteNombre}</Dato>
        <Dato etiqueta="Cancha">{reserva.espacio.nombre}</Dato>
        <Dato etiqueta="Horario">
          {formatHora(reserva.fechaInicio)} a {formatHora(reserva.fechaFin)}
        </Dato>
      </dl>

      {error && <p className="mb-3 text-sm text-danger">{error}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={onClose} className={BOTON_SECUNDARIO}>
          Cerrar
        </button>
        <button
          type="button"
          onClick={cancelar}
          disabled={isPending}
          className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
        >
          {evento ? "Cancelar evento" : "Cancelar reserva"}
        </button>
      </div>
    </Marco>
  )
}
