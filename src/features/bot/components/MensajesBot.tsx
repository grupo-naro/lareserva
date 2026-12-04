"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { MensajeBot } from "@prisma/client"
import {
  actualizarMensajeBotAction,
  borrarMensajeBotAction,
  crearMensajeBotAction,
  reordenarPresentacionAction,
} from "../actions"

const INPUT = "w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
const BOTON = "rounded-lg bg-action px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
const BOTON_CHICO = "rounded border border-line px-2 py-1 text-xs text-ink-muted hover:text-ink disabled:opacity-40"

function EditorMensaje({
  mensaje,
  borrable,
  onSubir,
  onBajar,
}: {
  mensaje: MensajeBot
  borrable: boolean
  onSubir?: () => void
  onBajar?: () => void
}) {
  const router = useRouter()
  const [titulo, setTitulo] = useState(mensaje.titulo)
  const [texto, setTexto] = useState(mensaje.texto)
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [pending, startTransition] = useTransition()
  const cambiado = titulo !== mensaje.titulo || texto !== mensaje.texto

  function correr(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null)
    setGuardado(false)
    startTransition(async () => {
      const res = await fn()
      if (!res.ok) setError(res.error ?? "Error")
      else {
        setGuardado(true)
        router.refresh()
      }
    })
  }

  return (
    <div className={`rounded-xl border bg-surface p-4 ${mensaje.activo ? "border-line" : "border-dashed border-line opacity-70"}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} className={`${INPUT} max-w-xs font-medium`} aria-label="Título interno" />
        {texto.startsWith("[BORRADOR]") && (
          <span className="rounded-full border border-warn-border bg-warn-bg px-2 py-0.5 text-xs text-warn-text">Borrador: reemplazar</span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {onSubir && <button type="button" onClick={onSubir} disabled={pending} className={BOTON_CHICO} aria-label="Subir">↑</button>}
          {onBajar && <button type="button" onClick={onBajar} disabled={pending} className={BOTON_CHICO} aria-label="Bajar">↓</button>}
          <label className="ml-2 flex items-center gap-1 text-xs text-ink">
            <input
              type="checkbox"
              checked={mensaje.activo}
              disabled={pending}
              onChange={(e) => correr(() => actualizarMensajeBotAction(mensaje.id, { activo: e.target.checked }))}
              className="accent-action"
            />
            Activo
          </label>
        </div>
      </div>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={6} className={INPUT} aria-label={`Texto de ${mensaje.titulo}`} />
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      {guardado && !cambiado && <p className="mt-2 text-sm text-action">Guardado.</p>}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          disabled={pending || !cambiado}
          onClick={() => correr(() => actualizarMensajeBotAction(mensaje.id, { titulo, texto }))}
          className={BOTON}
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
        {borrable && (
          <button
            type="button"
            disabled={pending}
            onClick={() => window.confirm(`¿Borrar "${mensaje.titulo}"?`) && correr(() => borrarMensajeBotAction(mensaje.id))}
            className="text-sm text-danger hover:underline"
          >
            Borrar
          </button>
        )}
      </div>
    </div>
  )
}

export function MensajesBot({ mensajes }: { mensajes: MensajeBot[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const presentacion = mensajes.filter((m) => m.tipo === "presentacion").sort((a, b) => a.orden - b.orden)
  const derivacion = mensajes.find((m) => m.tipo === "derivacion")
  const cancha = mensajes.find((m) => m.tipo === "alquiler_cancha")

  function mover(i: number, delta: number) {
    const ids = presentacion.map((m) => m.id)
    const j = i + delta
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    startTransition(async () => {
      const res = await reordenarPresentacionAction(ids)
      if (!res.ok) setError(res.error)
      else router.refresh()
    })
  }

  function agregar() {
    startTransition(async () => {
      const res = await crearMensajeBotAction({ tipo: "presentacion", titulo: "Nuevo mensaje", texto: "[BORRADOR] Escribí el mensaje acá." })
      if (!res.ok) setError(res.error)
      else router.refresh()
    })
  }

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-1 text-lg font-semibold text-ink">Mensajes de presentación</h2>
        <p className="mb-3 text-sm text-ink-muted">
          El bot manda estos mensajes tal cual, en este orden, a quien consulta por eventos (una sola vez por cliente). Los
          inactivos no se mandan.
        </p>
        <div className="space-y-3">
          {presentacion.map((m, i) => (
            <EditorMensaje
              key={m.id}
              mensaje={m}
              borrable
              onSubir={i > 0 ? () => mover(i, -1) : undefined}
              onBajar={i < presentacion.length - 1 ? () => mover(i, 1) : undefined}
            />
          ))}
        </div>
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <button type="button" onClick={agregar} disabled={pending} className="mt-3 text-sm font-medium text-action hover:underline">
          + Agregar mensaje
        </button>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-semibold text-ink">Mensajes fijos</h2>
        <p className="mb-3 text-sm text-ink-muted">
          Derivación: lo recibe el cliente cuando quiere reservar. Alquiler de cancha: lo recibe quien pregunta por alquiler
          común antes de pasarlo al encargado.
        </p>
        <div className="space-y-3">
          {derivacion && <EditorMensaje mensaje={derivacion} borrable={false} />}
          {cancha && <EditorMensaje mensaje={cancha} borrable={false} />}
        </div>
      </section>
    </div>
  )
}
