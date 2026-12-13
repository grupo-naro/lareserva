"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { formatPesosSinCentavos } from "@/lib/format"
import { linkWhatsapp } from "@/features/landing/whatsapp"
import { reservarCanchaWebAction } from "@/features/canchas/actions-publicas"
import type { CanchaDisponible, HorarioLibre } from "@/features/canchas/disponibilidad"
import type { ReservaWebResumen } from "@/features/canchas/reserva-web"

const NO_DISPONIBLE = "Ese horario ya no está disponible. Elegí otro."

type Elegido = { cancha: CanchaDisponible; horario: HorarioLibre }

export function ReservaWeb({ canchas }: { canchas: CanchaDisponible[] }) {
  const router = useRouter()
  const [elegido, setElegido] = useState<Elegido | null>(null)
  const [nombre, setNombre] = useState("")
  const [telefono, setTelefono] = useState("")
  const [sitioWeb, setSitioWeb] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [listo, setListo] = useState<ReservaWebResumen | null>(null)
  const [enviando, startTransition] = useTransition()
  const panelRef = useRef<HTMLElement>(null)

  if (listo) {
    const mensaje = `Hola! Reservé la cancha ${listo.cancha} el ${listo.dia} a las ${listo.hora} desde la web`
    return (
      <div
        role="status"
        // Al aparecer, lo traemos a la vista (en el celular el formulario estaba más abajo).
        ref={(el) => el?.scrollIntoView({ behavior: "smooth", block: "start" })}
        className="mt-8 scroll-mt-24 rounded-3xl border border-cubierta-borde bg-cubierta p-6 sm:p-10">
        <p className="font-titulos text-4xl font-black uppercase leading-none sm:text-5xl">¡Listo!</p>
        <p className="mt-3 text-lg">
          Cancha {listo.cancha}, {listo.dia} a las {listo.hora}.
        </p>
        <p className="mt-1 text-hueso-suave">La seña se coordina por WhatsApp.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={linkWhatsapp(mensaje)}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center rounded-full bg-whatsapp px-6 py-3.5 font-semibold text-asfalto hover:bg-[#3be07a]"
          >
            Escribinos por WhatsApp
          </a>
          <button
            type="button"
            onClick={() => {
              setListo(null)
              setElegido(null)
              router.refresh()
            }}
            className="rounded-full border border-hueso/30 px-6 py-3.5 font-semibold hover:border-hueso"
          >
            Hacer otra reserva
          </button>
        </div>
      </div>
    )
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!elegido) return
    setError(null)
    startTransition(async () => {
      const res = await reservarCanchaWebAction({
        espacioId: elegido.cancha.id,
        inicioISO: elegido.horario.inicioISO,
        nombre,
        telefono,
        sitioWeb,
      })
      if (res.ok) {
        setListo(res.data)
        return
      }
      setError(res.error)
      if (res.error === NO_DISPONIBLE) {
        setElegido(null)
        router.refresh()
      }
    })
  }

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        {error && !elegido && (
          <p role="alert" className="rounded-xl border border-chaleco/60 bg-chaleco/10 px-4 py-3 text-sm text-chaleco-texto">
            {error}
          </p>
        )}
        {canchas.map((cancha) => (
          <section key={cancha.id} aria-labelledby={`cancha-${cancha.id}`} className="rounded-2xl border border-cubierta-borde bg-cubierta p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 id={`cancha-${cancha.id}`} className="font-titulos text-2xl font-black uppercase">
                Cancha {cancha.nombre}
                <span className="ml-2 text-sm font-semibold normal-case text-hueso-suave">
                  Fútbol {cancha.tipoCancha === "nueve" ? "9" : "6"}
                </span>
              </h2>
              {cancha.precioCentavos > 0 && (
                <p className="shrink-0 text-sm text-hueso-suave">
                  <span className="font-semibold text-hueso">{formatPesosSinCentavos(cancha.precioCentavos)}</span>/hora
                </p>
              )}
            </div>
            {cancha.horarios.length === 0 ? (
              <p className="mt-3 text-sm text-hueso-suave">No quedan horarios este día.</p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {cancha.horarios.map((h) => {
                  const activo = elegido?.cancha.id === cancha.id && elegido.horario.inicioISO === h.inicioISO
                  return (
                    <li key={h.inicioISO}>
                      <button
                        type="button"
                        aria-pressed={activo}
                        aria-label={`Cancha ${cancha.nombre}, ${h.etiqueta}`}
                        onClick={() => {
                          setElegido({ cancha, horario: h })
                          setError(null)
                          // En el celular el formulario queda abajo de la lista: lo acercamos.
                          if (window.innerWidth < 1024) {
                            requestAnimationFrame(() =>
                              panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                            )
                          }
                        }}
                        className={`rounded-lg border px-3 py-2 text-sm font-semibold tabular-nums transition-colors ${
                          activo
                            ? "border-chaleco bg-chaleco text-asfalto"
                            : "border-cubierta-borde bg-asfalto hover:border-hueso/50"
                        }`}
                      >
                        {h.etiqueta}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ))}
      </div>

      <aside ref={panelRef} className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
        {elegido ? (
          <form onSubmit={enviar} className="rounded-2xl border border-hueso/20 bg-cubierta p-5">
            <p className="text-sm text-hueso-suave">Tu turno</p>
            <p className="font-titulos text-3xl font-black uppercase leading-tight">
              Cancha {elegido.cancha.nombre} · {elegido.horario.etiqueta}
            </p>
            {elegido.cancha.precioCentavos > 0 && (
              <p className="text-sm text-hueso-suave">{formatPesosSinCentavos(elegido.cancha.precioCentavos)} la hora</p>
            )}

            <label className="mt-5 block text-sm font-semibold" htmlFor="reserva-nombre">
              Nombre
            </label>
            <input
              id="reserva-nombre"
              required
              autoComplete="name"
              maxLength={80}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="mt-1 w-full rounded-lg border border-cubierta-borde bg-asfalto px-3 py-2.5 text-hueso focus:border-hueso focus:outline-none"
            />

            <label className="mt-4 block text-sm font-semibold" htmlFor="reserva-telefono">
              Celular (WhatsApp)
            </label>
            <input
              id="reserva-telefono"
              type="tel"
              required
              autoComplete="tel"
              inputMode="tel"
              placeholder="11 2345 6789"
              maxLength={30}
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="mt-1 w-full rounded-lg border border-cubierta-borde bg-asfalto px-3 py-2.5 text-hueso placeholder:text-hueso-suave/60 focus:border-hueso focus:outline-none"
            />

            {/* Campo trampa: invisible para personas, los bots lo completan. */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="reserva-sitio">Sitio web</label>
              <input
                id="reserva-sitio"
                tabIndex={-1}
                autoComplete="off"
                value={sitioWeb}
                onChange={(e) => setSitioWeb(e.target.value)}
              />
            </div>

            {error && (
              <p role="alert" className="mt-4 text-sm text-chaleco-texto">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="mt-5 w-full rounded-full bg-chaleco px-6 py-3.5 font-semibold text-asfalto transition-colors hover:bg-chaleco-oscuro disabled:opacity-60"
            >
              {enviando ? "Reservando…" : "Reservar"}
            </button>
            <p className="mt-3 text-xs text-hueso-suave">Sin pago online. La seña se coordina por WhatsApp.</p>
          </form>
        ) : (
          <p className="rounded-2xl border border-dashed border-cubierta-borde p-5 text-sm text-hueso-suave">
            Tocá un horario para reservarlo.
          </p>
        )}
      </aside>
    </div>
  )
}
