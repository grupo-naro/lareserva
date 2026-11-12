"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { Actividad } from "@prisma/client"
import { crearPackAction, actualizarPackAction } from "../../actions"
import type { PackConItems, PackInput } from "../../service"
import { FOTOS } from "../../fotos"
import { slugify } from "../../slug"
import { ListaEditable } from "./ListaEditable"

const INPUT =
  "w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"

interface ItemForm {
  actividadId: string
  horas: string
  etiqueta: string
}

const FOTOS_PORTADA = FOTOS.filter((f) => !f.soloTarjeta)

export function PackForm({ pack, actividades }: { pack: PackConItems | null; actividades: Actividad[] }) {
  const router = useRouter()
  const [nombre, setNombre] = useState(pack?.nombre ?? "")
  const [slug, setSlug] = useState(pack?.slug ?? "")
  const [descripcion, setDescripcion] = useState(pack?.descripcion ?? "")
  const [detalles, setDetalles] = useState<string[]>(pack?.detalles ?? [])
  const [fotoPortada, setFotoPortada] = useState(pack?.fotoPortada ?? FOTOS_PORTADA[0].clave)
  const [activo, setActivo] = useState(pack?.activo ?? true)
  const [orden, setOrden] = useState(pack?.orden ?? 0)
  const [items, setItems] = useState<ItemForm[]>(
    pack?.items.map((i) => ({
      actividadId: i.actividadId,
      horas: i.horas?.toString() ?? "",
      etiqueta: i.etiqueta ?? "",
    })) ?? []
  )
  const [error, setError] = useState<string | null>(null)
  const [guardado, setGuardado] = useState(false)
  const [pending, startTransition] = useTransition()

  const slugFinal = slugify(slug || nombre)

  function cambiarItem(i: number, cambio: Partial<ItemForm>) {
    setItems(items.map((item, j) => (j === i ? { ...item, ...cambio } : item)))
  }

  function mover(i: number, delta: number) {
    const j = i + delta
    if (j < 0 || j >= items.length) return
    const copia = [...items]
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
    setItems(copia)
  }

  function guardar(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setGuardado(false)
    const input: PackInput = {
      nombre,
      slug,
      descripcion,
      detalles,
      fotoPortada,
      activo,
      orden,
      items: items.map((i) => ({
        actividadId: i.actividadId,
        horas: i.horas.trim() === "" ? null : Number(i.horas.replace(",", ".")),
        etiqueta: i.etiqueta.trim() || null,
      })),
    }
    startTransition(async () => {
      const res = pack ? await actualizarPackAction(pack.id, input) : await crearPackAction(input)
      if (!res.ok) {
        setError(res.error)
        return
      }
      setSlug(res.data.slug)
      setGuardado(true)
      if (!pack) router.push(`/admin/packs/${res.data.id}`)
      else router.refresh()
    })
  }

  return (
    <form onSubmit={guardar} className="max-w-3xl space-y-5 rounded-xl border border-line bg-surface p-5">
      <label className="block text-sm text-ink">
        Nombre del pack
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Pack Cumpleaños" className={`${INPUT} mt-1`} />
      </label>

      <label className="block text-sm text-ink">
        Link (se arma solo con el nombre)
        <div className="mt-1 flex items-center gap-1 text-sm text-ink-muted">
          <span className="shrink-0">/packs/</span>
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={slugify(nombre)} className={INPUT} />
        </div>
        {pack && slugFinal !== pack.slug && (
          <span className="mt-1 block text-xs text-warn-text">
            Si cambiás el link, el anterior (/packs/{pack.slug}) deja de funcionar.
          </span>
        )}
      </label>

      <label className="block text-sm text-ink">
        Descripción
        <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} placeholder="Contá para quién es y qué lo hace especial." className={`${INPUT} mt-1`} />
      </label>

      <div className="text-sm text-ink">
        <p className="mb-2 font-medium">Actividades incluidas</p>
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-2">
              <select value={item.actividadId} onChange={(e) => cambiarItem(i, { actividadId: e.target.value })} className={`${INPUT} w-auto`}>
                {actividades.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
              <input type="number" min="0.5" step="0.5" value={item.horas} onChange={(e) => cambiarItem(i, { horas: e.target.value })} placeholder="Horas" className={`${INPUT} w-24`} />
              <input value={item.etiqueta} onChange={(e) => cambiarItem(i, { etiqueta: e.target.value })} placeholder="Opcional: toda la tarde" className={`${INPUT} w-48 flex-1`} />
              <div className="flex gap-1">
                <button type="button" onClick={() => mover(i, -1)} className="rounded border border-line px-2 text-ink-muted" aria-label="Subir">↑</button>
                <button type="button" onClick={() => mover(i, 1)} className="rounded border border-line px-2 text-ink-muted" aria-label="Bajar">↓</button>
                <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="rounded border border-line px-2 text-ink-muted hover:text-danger" aria-label="Quitar">✕</button>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setItems([...items, { actividadId: actividades[0]?.id ?? "", horas: "", etiqueta: "" }])}
          className="mt-2 text-sm font-medium text-action hover:underline"
        >
          + Agregar actividad
        </button>
      </div>

      <div className="text-sm text-ink">
        <p className="mb-1 font-medium">Detalles (opcional)</p>
        <ListaEditable valores={detalles} onChange={setDetalles} placeholder="Ej.: Hasta 20 chicos" textoAgregar="Agregar detalle" />
      </div>

      <div className="text-sm text-ink">
        <p className="mb-2 font-medium">Foto de portada</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {FOTOS_PORTADA.map((f) => (
            <button
              key={f.clave}
              type="button"
              onClick={() => setFotoPortada(f.clave)}
              className={`relative aspect-square overflow-hidden rounded-lg border-2 ${fotoPortada === f.clave ? "border-action" : "border-transparent"}`}
              aria-label={f.alt}
              aria-pressed={fotoPortada === f.clave}
            >
              <Image src={f.src} alt="" fill sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-6 text-sm text-ink">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="accent-action" />
          Mostrar en la web
        </label>
        <label className="flex items-center gap-2">
          Orden
          <input type="number" value={orden} onChange={(e) => setOrden(Number(e.target.value))} className={`${INPUT} w-20`} />
        </label>
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}
      {guardado && <p className="text-sm text-action">Guardado. La web ya se actualizó.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-lg bg-action px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {pending ? "Guardando…" : pack ? "Guardar cambios" : "Crear pack"}
        </button>
        {pack?.activo && (
          <Link href={`/packs/${pack.slug}`} target="_blank" className="text-sm text-action hover:underline">
            Ver en la web ↗
          </Link>
        )}
      </div>
    </form>
  )
}
