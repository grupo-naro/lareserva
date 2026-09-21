# Eventos multi-espacio en la agenda — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir cargar un evento que ocupa varios espacios en horarios distintos (ej. "Cumpleaños de Martín" en Zona GM, Pinball y Fútbol) como una sola operación, y verlo/cancelarlo como una unidad en la agenda.

**Architecture:** Nuevo modelo `Evento` (1) —(N)→ `Reserva` vía `Reserva.eventoId` opcional. Cada "pata" del evento sigue siendo una `Reserva` normal (mismo chequeo de solapamiento, misma vista de grilla); el nombre/teléfono/notas del evento se copian a cada pata al crearla, así la grilla diaria (`AgendaDiaria.tsx`) no necesita ningún cambio de renderizado. Alta atómica de todas las patas vía transacción `Serializable` (mismo patrón que ya usa `crearReserva`). Cancelar el evento cancela todas sus patas confirmadas de una.

**Tech Stack:** Next.js 16 (App Router, Server Actions), Prisma 6 / PostgreSQL (Neon), Vitest (tests de integración contra DB real), Tailwind v4.

**Spec:** `docs/superpowers/specs/2026-09-21-eventos-multi-espacio-design.md`

## Global Constraints

- Las reservas sueltas (`eventoId` null) no cambian de comportamiento en absoluto — `crearReserva`/`cancelarReserva` no se tocan.
- `clienteNombre`, `clienteTelefono` y `notas` del evento se copian (denormalizan) a cada `Reserva` pata al crearla — nunca se leen por relación en la grilla.
- `Evento` no tiene campo `estado` — el estado de cancelación vive únicamente en cada `Reserva`.
- Alta atómica: todas las patas se crean juntas o ninguna, dentro de una transacción `Serializable`, con el mismo criterio de solapamiento que `crearReserva` (`fechaInicioA < fechaFinB AND fechaFinA > fechaInicioB` sobre reservas `confirmada` del mismo `espacioId`).
- Mínimo 1 pata por evento.
- Sin edición posterior de un evento ya creado en esta versión — solo alta completa y cancelación completa.
- **Nota sobre tests:** en una sesión anterior, la base de test (`.env.test`, host Neon `ep-weathered-hat...`) resultó inalcanzable (TCP conecta, el protocolo Postgres falla). Antes de correr los tests de este plan, verificar con `npx dotenv -e .env.test -- npx prisma db execute --schema prisma/schema.prisma --stdin <<< "SELECT 1;"` — si sigue fallando, no bloquea escribir/revisar el código, pero los pasos de "correr los tests" de este plan no van a poder ejecutarse hasta que se resuelva.

---

## File Structure

- `prisma/schema.prisma` — modelo `Evento`, campo `Reserva.eventoId` + relación, `Usuario.eventosCreados`.
- `src/features/agenda/service.ts` — nuevas `crearEvento`, `cancelarEvento`; `listReservasPorDia` amplía su `include`.
- `src/features/agenda/actions.ts` — nuevas `crearEventoAction`, `cancelarEventoAction`.
- `src/features/agenda/components/EventoModal.tsx` (nuevo) — formulario de alta de evento multi-pata.
- `src/features/agenda/components/NuevoEventoBoton.tsx` (nuevo) — botón "+ Evento" con su propio estado de apertura, para no tocar el estado de modal que ya maneja `AgendaDiaria`.
- `src/features/agenda/components/ReservaModal.tsx` — el tipo `ReservaConEspacio` se amplía con `evento`; el branch de detalle muestra las patas hermanas y cambia a "Cancelar evento" cuando corresponde.
- `src/app/agenda/page.tsx` — agrega `<NuevoEventoBoton />` junto a "Vista mes".
- `tests/agenda-eventos.test.ts` (nuevo) — cubre `crearEvento`, `cancelarEvento`, y el `include` de `listReservasPorDia`.

---

## Task 1: Modelo de datos — `Evento` y `Reserva.eventoId`

**Files:**
- Modify: `prisma/schema.prisma:15-34` (bloque `model Usuario`), `prisma/schema.prisma:51-66` (bloque `model Reserva`)
- Create: nueva carpeta de migración bajo `prisma/migrations/` (generada por Prisma)

**Interfaces:**
- Produces: modelo Prisma `Evento` con campos `id, nombre, clienteTelefono, notas, usuarioCreacionId, createdAt, reservas`; campo `Reserva.eventoId: string | null` + relación `evento`.

- [ ] **Step 1: Agregar el modelo `Evento` y el campo `eventoId` en `Reserva`**

En `prisma/schema.prisma`, agregar el modelo `Evento` inmediatamente antes de `model Reserva` (después del `enum EstadoReserva`, línea 50):

```prisma
model Evento {
  id                String   @id @default(cuid())
  nombre            String
  clienteTelefono   String?
  notas             String?
  usuarioCreacionId String
  usuarioCreacion   Usuario  @relation(fields: [usuarioCreacionId], references: [id])
  createdAt         DateTime @default(now())

  reservas Reserva[]
}
```

Modificar `model Reserva` (líneas 51-66) agregando `eventoId` y la relación, después de `usuarioCreacion`:

```prisma
model Reserva {
  id                String        @id @default(cuid())
  espacioId         String
  espacio           Espacio       @relation(fields: [espacioId], references: [id])
  fechaInicio       DateTime
  fechaFin          DateTime
  clienteNombre     String
  clienteTelefono   String?
  estado            EstadoReserva @default(confirmada)
  notas             String?
  usuarioCreacionId String
  usuarioCreacion   Usuario       @relation(fields: [usuarioCreacionId], references: [id])
  eventoId          String?
  evento            Evento?       @relation(fields: [eventoId], references: [id])
  createdAt         DateTime      @default(now())

  @@index([espacioId, fechaInicio])
}
```

Modificar `model Usuario` (líneas 15-34) agregando la relación inversa, junto a `reservasCreadas` (línea 33):

```prisma
  reservasCreadas    Reserva[]
  eventosCreados     Evento[]
```

- [ ] **Step 2: Formatear el schema**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx prisma format`
Expected: `Formatted prisma\schema.prisma` sin errores.

- [ ] **Step 3: Crear y aplicar la migración contra la base principal**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx dotenv -e .env -- npx prisma migrate dev --name add_eventos`
Expected: `Your database is now in sync with your schema.` y una carpeta nueva en `prisma/migrations/`.

- [ ] **Step 4: Aplicar la misma migración a la base de test**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx dotenv -e .env.test -- npx prisma migrate deploy`
Expected: migración aplicada. Si falla con `P1001` (base inalcanzable), es el problema conocido de infraestructura descrito en Global Constraints — anotarlo y seguir con el resto del plan; los pasos de test de las Tasks 2-3 van a quedar bloqueados hasta que se resuelva, pero el resto del código se puede seguir escribiendo y revisando por tipos.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat: add Evento model for multi-space events"
```

---

## Task 2: Service — `crearEvento` y `cancelarEvento`

**Files:**
- Modify: `src/features/agenda/service.ts` (agregar al final del archivo, después de `contarReservasPorDiaEnMes`)
- Test: `tests/agenda-eventos.test.ts` (nuevo)

**Interfaces:**
- Consumes: `prisma` de `@/lib/prisma`; `Prisma` de `@prisma/client` (ya importados en `service.ts`); `crearEspacio`, `crearReserva` de `./service` (para el setup de tests).
- Produces:
  - `interface PataEventoInput { espacioId: string; fechaInicio: Date; fechaFin: Date }`
  - `interface CrearEventoInput { nombre: string; clienteTelefono?: string; notas?: string; usuarioCreacionId: string; patas: PataEventoInput[] }`
  - `crearEvento(input: CrearEventoInput): Promise<Evento & { reservas: (Reserva & { espacio: Espacio })[] }>`
  - `cancelarEvento(eventoId: string): Promise<{ count: number }>`

- [ ] **Step 1: Escribir los tests (van a fallar porque `crearEvento`/`cancelarEvento` no existen todavía)**

Crear `tests/agenda-eventos.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearEspacio, crearReserva, crearEvento, cancelarEvento, listReservasPorDia } from "@/features/agenda/service"

let usuarioId: string
let espacioAId: string
let espacioBId: string
let espacioCId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  espacioAId = (await crearEspacio({ nombre: "Zona GM" })).id
  espacioBId = (await crearEspacio({ nombre: "Pinball" })).id
  espacioCId = (await crearEspacio({ nombre: "Fútbol" })).id
})

function fecha(horas: number, dia = 15) {
  return new Date(2026, 9, dia, horas, 0, 0, 0)
}

describe("agenda/service — crearEvento", () => {
  it("crea una reserva por pata, todas con el mismo eventoId y el nombre del evento", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      usuarioCreacionId: usuarioId,
      patas: [
        { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
        { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
        { espacioId: espacioCId, fechaInicio: fecha(18), fechaFin: fecha(19) },
      ],
    })

    expect(evento.reservas).toHaveLength(3)
    for (const reserva of evento.reservas) {
      expect(reserva.eventoId).toBe(evento.id)
      expect(reserva.clienteNombre).toBe("Cumpleaños de Martín")
      expect(reserva.estado).toBe("confirmada")
    }
  })

  it("copia teléfono y notas del evento a cada pata", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      clienteTelefono: "1122334455",
      notas: "Cumple de 10 años",
      usuarioCreacionId: usuarioId,
      patas: [{ espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) }],
    })

    expect(evento.reservas[0].clienteTelefono).toBe("1122334455")
    expect(evento.reservas[0].notas).toBe("Cumple de 10 años")
  })

  it("rechaza el evento completo si una pata se superpone con una reserva existente, sin crear ninguna", async () => {
    await crearReserva({
      espacioId: espacioBId,
      fechaInicio: fecha(17),
      fechaFin: fecha(18),
      clienteNombre: "Otra reserva",
      usuarioCreacionId: usuarioId,
    })

    await expect(
      crearEvento({
        nombre: "Cumpleaños de Martín",
        usuarioCreacionId: usuarioId,
        patas: [
          { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
          { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
        ],
      })
    ).rejects.toThrow(/se superpone/i)

    const reservas = await prisma.reserva.findMany({ where: { clienteNombre: "Cumpleaños de Martín" } })
    expect(reservas).toHaveLength(0)
    const eventos = await prisma.evento.findMany({ where: { nombre: "Cumpleaños de Martín" } })
    expect(eventos).toHaveLength(0)
  })

  it("rechaza un evento sin patas", async () => {
    await expect(
      crearEvento({ nombre: "Vacío", usuarioCreacionId: usuarioId, patas: [] })
    ).rejects.toThrow(/al menos/i)
  })

  it("rechaza una pata cuya fecha de fin no es posterior a la de inicio", async () => {
    await expect(
      crearEvento({
        nombre: "Cumpleaños de Martín",
        usuarioCreacionId: usuarioId,
        patas: [{ espacioId: espacioAId, fechaInicio: fecha(17), fechaFin: fecha(16) }],
      })
    ).rejects.toThrow(/fin/i)
  })
})

describe("agenda/service — cancelarEvento", () => {
  it("cancela todas las patas confirmadas y libera los horarios", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      usuarioCreacionId: usuarioId,
      patas: [
        { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
        { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
      ],
    })

    const resultado = await cancelarEvento(evento.id)
    expect(resultado.count).toBe(2)

    const reservas = await prisma.reserva.findMany({ where: { eventoId: evento.id } })
    expect(reservas.every((r) => r.estado === "cancelada")).toBe(true)

    const nueva = await crearReserva({
      espacioId: espacioAId,
      fechaInicio: fecha(16),
      fechaFin: fecha(17),
      clienteNombre: "Nuevo",
      usuarioCreacionId: usuarioId,
    })
    expect(nueva.id).toBeDefined()
  })
})

describe("agenda/service — listReservasPorDia incluye el evento", () => {
  it("cada pata trae las reservas hermanas de su evento", async () => {
    const evento = await crearEvento({
      nombre: "Cumpleaños de Martín",
      usuarioCreacionId: usuarioId,
      patas: [
        { espacioId: espacioAId, fechaInicio: fecha(16), fechaFin: fecha(17) },
        { espacioId: espacioBId, fechaInicio: fecha(17), fechaFin: fecha(18) },
      ],
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    const pataA = reservas.find((r) => r.espacioId === espacioAId)
    expect(pataA?.evento?.id).toBe(evento.id)
    expect(pataA?.evento?.reservas).toHaveLength(2)
  })

  it("una reserva suelta no trae evento", async () => {
    await crearReserva({
      espacioId: espacioAId,
      fechaInicio: fecha(16),
      fechaFin: fecha(17),
      clienteNombre: "Suelto",
      usuarioCreacionId: usuarioId,
    })
    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas[0].evento).toBeNull()
  })
})
```

- [ ] **Step 2: Correr los tests y verificar que fallan**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx dotenv -e .env.test -- npx vitest run tests/agenda-eventos.test.ts`
Expected: FAIL — `crearEvento`/`cancelarEvento` no existen en `./service` (error de import/tipo). Si falla antes con `P1001` (base de test inalcanzable), ver la nota en Global Constraints; no se puede completar este task hasta que la base responda.

- [ ] **Step 3: Implementar `crearEvento` y `cancelarEvento`**

Agregar al final de `src/features/agenda/service.ts` (después de `contarReservasPorDiaEnMes`, línea 136):

```ts
export interface PataEventoInput {
  espacioId: string
  fechaInicio: Date
  fechaFin: Date
}

export interface CrearEventoInput {
  nombre: string
  clienteTelefono?: string
  notas?: string
  usuarioCreacionId: string
  patas: PataEventoInput[]
}

export async function crearEvento(input: CrearEventoInput) {
  if (input.patas.length === 0) {
    throw new Error("El evento necesita al menos un espacio y horario")
  }
  for (const pata of input.patas) {
    if (pata.fechaFin <= pata.fechaInicio) {
      throw new Error("La fecha de fin debe ser posterior a la de inicio")
    }
  }

  try {
    const evento = await prisma.$transaction(
      async (tx) => {
        const nuevoEvento = await tx.evento.create({
          data: {
            nombre: input.nombre,
            clienteTelefono: input.clienteTelefono,
            notas: input.notas,
            usuarioCreacionId: input.usuarioCreacionId,
          },
        })

        for (const pata of input.patas) {
          const solapadas = await tx.reserva.findMany({
            where: {
              espacioId: pata.espacioId,
              estado: "confirmada",
              fechaInicio: { lt: pata.fechaFin },
              fechaFin: { gt: pata.fechaInicio },
            },
          })
          if (solapadas.length > 0) {
            throw new Error(`Ese horario se superpone con la reserva de ${solapadas[0].clienteNombre}`)
          }

          await tx.reserva.create({
            data: {
              espacioId: pata.espacioId,
              fechaInicio: pata.fechaInicio,
              fechaFin: pata.fechaFin,
              clienteNombre: input.nombre,
              clienteTelefono: input.clienteTelefono,
              notas: input.notas,
              eventoId: nuevoEvento.id,
              usuarioCreacionId: input.usuarioCreacionId,
            },
          })
        }

        return nuevoEvento
      },
      { isolationLevel: "Serializable" }
    )

    return await prisma.evento.findUniqueOrThrow({
      where: { id: evento.id },
      include: { reservas: { include: { espacio: true } } },
    })
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      throw new Error("Ese horario ya no está disponible, otra reserva lo tomó justo ahora")
    }
    throw e
  }
}

export function cancelarEvento(eventoId: string) {
  return prisma.reserva.updateMany({
    where: { eventoId, estado: "confirmada" },
    data: { estado: "cancelada" },
  })
}
```

También ampliar el `include` de `listReservasPorDia` (línea 99, `include: { espacio: true },`):

```ts
    include: {
      espacio: true,
      evento: { include: { reservas: { include: { espacio: true } } } },
    },
```

- [ ] **Step 4: Correr los tests y verificar que pasan**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx dotenv -e .env.test -- npx vitest run tests/agenda-eventos.test.ts tests/agenda-reservas.test.ts`
Expected: todos los tests en verde (incluye `agenda-reservas.test.ts` para confirmar que el cambio al `include` no rompió nada existente).

- [ ] **Step 5: Type-check**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx tsc --noEmit -p .`
Expected: sin errores.

- [ ] **Step 6: Commit**

```bash
git add src/features/agenda/service.ts tests/agenda-eventos.test.ts
git commit -m "feat: add crearEvento/cancelarEvento service functions"
```

---

## Task 3: Actions — `crearEventoAction`, `cancelarEventoAction`

**Files:**
- Modify: `src/features/agenda/actions.ts`

**Interfaces:**
- Consumes: `crearEvento`, `cancelarEvento`, `type CrearEventoInput` de `./service` (Task 2); `ActionResult<T>` y `requireUsuario` ya definidos en este archivo.
- Produces:
  - `crearEventoAction(input: Omit<CrearEventoInput, "usuarioCreacionId">): Promise<ActionResult<Awaited<ReturnType<typeof crearEvento>>>>`
  - `cancelarEventoAction(eventoId: string): Promise<ActionResult<Awaited<ReturnType<typeof cancelarEvento>>>>`

No hay tests dedicados para este archivo — es un wrapper delgado sobre el service, mismo criterio que ya aplican `crearReservaAction`/`cancelarReservaAction` (sin tests propios, cubiertos indirectamente por el type-check y el uso desde la UI).

- [ ] **Step 1: Agregar el import de las nuevas funciones**

En `src/features/agenda/actions.ts`, reemplazar el bloque de import (líneas 4-13):

```ts
import {
  crearReserva,
  cancelarReserva,
  crearEspacio,
  actualizarEspacio,
  contarReservasFuturasDeEspacio,
  crearEvento,
  cancelarEvento,
  type CrearReservaInput,
  type CrearEspacioInput,
  type ActualizarEspacioInput,
  type CrearEventoInput,
} from "./service"
```

- [ ] **Step 2: Agregar las dos actions**

Agregar al final de `src/features/agenda/actions.ts`:

```ts
export async function crearEventoAction(
  input: Omit<CrearEventoInput, "usuarioCreacionId">
): Promise<ActionResult<Awaited<ReturnType<typeof crearEvento>>>> {
  const usuario = await requireUsuario()
  try {
    const evento = await crearEvento({ ...input, usuarioCreacionId: usuario.id })
    return { ok: true, data: evento }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al crear el evento" }
  }
}

export async function cancelarEventoAction(
  eventoId: string
): Promise<ActionResult<Awaited<ReturnType<typeof cancelarEvento>>>> {
  await requireUsuario()
  try {
    const resultado = await cancelarEvento(eventoId)
    return { ok: true, data: resultado }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Error al cancelar el evento" }
  }
}
```

- [ ] **Step 3: Type-check**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx tsc --noEmit -p .`
Expected: sin errores.

- [ ] **Step 4: Commit**

```bash
git add src/features/agenda/actions.ts
git commit -m "feat: add crearEventoAction/cancelarEventoAction"
```

---

## Task 4: `EventoModal.tsx` — alta de evento multi-pata

**Files:**
- Create: `src/features/agenda/components/EventoModal.tsx`

**Interfaces:**
- Consumes: `crearEventoAction` de `../actions` (Task 3); tipo `Espacio` de `@prisma/client`.
- Produces: `EventoModal({ espacios, fecha, onClose }: { espacios: Espacio[]; fecha: string; onClose: () => void })` — componente cliente, sin estado externo.

No hay tests automatizados de componentes en este proyecto (solo tests de integración de `service.ts` contra la DB real) — la verificación de este task es type-check + lint + revisión manual en el navegador (mismo criterio ya usado para el resto de la UI de la agenda en esta conversación).

- [ ] **Step 1: Crear el componente**

Crear `src/features/agenda/components/EventoModal.tsx`:

```tsx
"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio } from "@prisma/client"
import { crearEventoAction } from "../actions"

interface PataForm {
  espacioId: string
  fechaInicio: string
  fechaFin: string
}

function sumarHora(valorLocal: string) {
  const d = new Date(valorLocal)
  d.setHours(d.getHours() + 1)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function pataVacia(fecha: string, espacios: Espacio[], desde?: string): PataForm {
  const fechaInicio = desde ?? `${fecha}T14:00`
  return {
    espacioId: espacios[0]?.id ?? "",
    fechaInicio,
    fechaFin: sumarHora(fechaInicio),
  }
}

export function EventoModal({
  espacios,
  fecha,
  onClose,
}: {
  espacios: Espacio[]
  fecha: string
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [nombre, setNombre] = useState("")
  const [clienteTelefono, setClienteTelefono] = useState("")
  const [notas, setNotas] = useState("")
  const [patas, setPatas] = useState<PataForm[]>([pataVacia(fecha, espacios)])

  function actualizarPata(indice: number, cambios: Partial<PataForm>) {
    setPatas((actuales) => actuales.map((p, i) => (i === indice ? { ...p, ...cambios } : p)))
  }

  function agregarPata() {
    const ultima = patas[patas.length - 1]
    setPatas((actuales) => [...actuales, pataVacia(fecha, espacios, ultima?.fechaFin)])
  }

  function quitarPata(indice: number) {
    setPatas((actuales) => actuales.filter((_, i) => i !== indice))
  }

  function confirmar() {
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await crearEventoAction({
          nombre,
          clienteTelefono: clienteTelefono || undefined,
          notas: notas || undefined,
          patas: patas.map((p) => ({
            espacioId: p.espacioId,
            fechaInicio: new Date(p.fechaInicio),
            fechaFin: new Date(p.fechaFin),
          })),
        })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el evento")
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div className="w-full max-w-lg rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-sm font-semibold text-ink">Nuevo evento</p>

        <div className="mb-4 space-y-2">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre del evento (ej. Cumpleaños de Martín)"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <input
            value={clienteTelefono}
            onChange={(e) => setClienteTelefono(e.target.value)}
            placeholder="Teléfono (opcional)"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Notas (opcional)"
            rows={2}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
        </div>

        <p className="mb-2 text-xs font-medium text-ink-muted">Espacios y horarios</p>
        <div className="mb-4 space-y-2">
          {patas.map((pata, indice) => (
            <div key={indice} className="flex items-center gap-2">
              <select
                value={pata.espacioId}
                onChange={(e) => actualizarPata(indice, { espacioId: e.target.value })}
                className="rounded-lg border border-line bg-surface px-2 py-2 text-sm text-ink outline-none focus:border-action"
              >
                {espacios.map((espacio) => (
                  <option key={espacio.id} value={espacio.id}>
                    {espacio.nombre}
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                value={pata.fechaInicio}
                onChange={(e) => actualizarPata(indice, { fechaInicio: e.target.value })}
                className="rounded-lg border border-line px-2 py-2 text-sm text-ink outline-none focus:border-action"
              />
              <input
                type="datetime-local"
                value={pata.fechaFin}
                onChange={(e) => actualizarPata(indice, { fechaFin: e.target.value })}
                className="rounded-lg border border-line px-2 py-2 text-sm text-ink outline-none focus:border-action"
              />
              {patas.length > 1 && (
                <button
                  type="button"
                  onClick={() => quitarPata(indice)}
                  className="shrink-0 rounded-lg border border-line px-2 py-2 text-xs text-ink-muted hover:bg-canvas"
                >
                  Quitar
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={agregarPata}
          className="mb-4 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
        >
          + Agregar espacio/horario
        </button>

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
            onClick={confirmar}
            disabled={isPending || !nombre || patas.some((p) => !p.espacioId)}
            className="flex-1 rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
          >
            Guardar evento
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Type-check y lint**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx tsc --noEmit -p . && npx eslint src/features/agenda/components/EventoModal.tsx`
Expected: sin errores en ninguno de los dos comandos.

- [ ] **Step 3: Commit**

```bash
git add src/features/agenda/components/EventoModal.tsx
git commit -m "feat: add EventoModal for multi-space event creation"
```

---

## Task 5: Entrada — botón "+ Evento" en la vista diaria

**Files:**
- Create: `src/features/agenda/components/NuevoEventoBoton.tsx`
- Modify: `src/app/agenda/page.tsx`

**Interfaces:**
- Consumes: `EventoModal` de `./EventoModal` (Task 4).
- Produces: `NuevoEventoBoton({ espacios, fecha }: { espacios: Espacio[]; fecha: string })` — componente cliente con su propio estado de apertura (no comparte el `modal` state que ya maneja `AgendaDiaria`).

- [ ] **Step 1: Crear el botón**

Crear `src/features/agenda/components/NuevoEventoBoton.tsx`:

```tsx
"use client"

import { useState } from "react"
import type { Espacio } from "@prisma/client"
import { EventoModal } from "./EventoModal"

export function NuevoEventoBoton({ espacios, fecha }: { espacios: Espacio[]; fecha: string }) {
  const [abierto, setAbierto] = useState(false)

  if (espacios.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
      >
        + Evento
      </button>
      {abierto && <EventoModal espacios={espacios} fecha={fecha} onClose={() => setAbierto(false)} />}
    </>
  )
}
```

- [ ] **Step 2: Agregar el botón a la cabecera de la agenda diaria**

En `src/app/agenda/page.tsx`, agregar el import junto a los demás (después de la línea 5, `import { SelectorFecha } ...`):

```ts
import { NuevoEventoBoton } from "@/features/agenda/components/NuevoEventoBoton"
```

Y en el JSX, agregar `<NuevoEventoBoton />` justo antes del link "Vista mes" (dentro del `<div className="flex items-center gap-2">`):

```tsx
          <SelectorFecha fecha={fechaYMD} />
          <NuevoEventoBoton espacios={espacios} fecha={fechaYMD} />
          <Link href="/agenda/mes" className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas">
            Vista mes
          </Link>
```

- [ ] **Step 3: Type-check y lint**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx tsc --noEmit -p . && npx eslint src/features/agenda/components/NuevoEventoBoton.tsx src/app/agenda/page.tsx`
Expected: sin errores.

- [ ] **Step 4: Commit**

```bash
git add src/features/agenda/components/NuevoEventoBoton.tsx src/app/agenda/page.tsx
git commit -m "feat: wire up the + Evento button in the daily agenda"
```

---

## Task 6: `ReservaModal.tsx` — detalle y cancelación de evento

**Files:**
- Modify: `src/features/agenda/components/ReservaModal.tsx` (reemplazo completo del archivo — los cambios tocan imports, el tipo exportado, y varios bloques del JSX dispersos)

**Interfaces:**
- Consumes: `cancelarEventoAction` de `../actions` (Task 3); tipo `Evento` de `@prisma/client`.
- Produces: `ReservaConEspacio` ampliado a `Reserva & { espacio: Espacio; evento: (Evento & { reservas: (Reserva & { espacio: Espacio })[] }) | null }` — este es el tipo que `AgendaDiaria.tsx` y `src/app/agenda/page.tsx` ya consumen indirectamente a través de `listReservasPorDia` (Task 2); no requiere cambios en esos archivos porque Prisma infiere la forma automáticamente y ya coincide.

- [ ] **Step 1: Reemplazar el archivo completo**

Reemplazar todo el contenido de `src/features/agenda/components/ReservaModal.tsx` por:

```tsx
"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio, Evento, Reserva } from "@prisma/client"
import { crearReservaAction, cancelarReservaAction, cancelarEventoAction } from "../actions"

export type ReservaConEspacio = Reserva & {
  espacio: Espacio
  evento: (Evento & { reservas: (Reserva & { espacio: Espacio })[] }) | null
}

export type ModalReserva =
  | { tipo: "nueva"; espacioId: string; fechaInicio: Date }
  | { tipo: "detalle"; reserva: ReservaConEspacio }

function aValorInputLocal(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatHora(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ReservaModal({
  modal,
  espacios,
  onClose,
}: {
  modal: ModalReserva
  espacios: Espacio[]
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const esNueva = modal.tipo === "nueva"
  const evento = modal.tipo === "detalle" ? modal.reserva.evento : null
  const fechaInicioDefault = esNueva ? modal.fechaInicio : modal.reserva.fechaInicio
  const fechaFinDefault = esNueva
    ? new Date(modal.fechaInicio.getTime() + 60 * 60 * 1000)
    : modal.reserva.fechaFin

  const [espacioId, setEspacioId] = useState(esNueva ? modal.espacioId : modal.reserva.espacioId)
  const [fechaInicio, setFechaInicio] = useState(aValorInputLocal(fechaInicioDefault))
  const [fechaFin, setFechaFin] = useState(aValorInputLocal(fechaFinDefault))
  const [clienteNombre, setClienteNombre] = useState(esNueva ? "" : modal.reserva.clienteNombre)
  const [clienteTelefono, setClienteTelefono] = useState(esNueva ? "" : modal.reserva.clienteTelefono ?? "")
  const [notas, setNotas] = useState(esNueva ? "" : modal.reserva.notas ?? "")

  function confirmar() {
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await crearReservaAction({
          espacioId,
          fechaInicio: new Date(fechaInicio),
          fechaFin: new Date(fechaFin),
          clienteNombre,
          clienteTelefono: clienteTelefono || undefined,
          notas: notas || undefined,
        })
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear la reserva")
      }
    })
  }

  function cancelar() {
    if (modal.tipo !== "detalle") return
    if (!window.confirm(`¿Cancelar la reserva de "${modal.reserva.clienteNombre}"?`)) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await cancelarReservaAction(modal.reserva.id)
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar la reserva")
      }
    })
  }

  function cancelarEventoCompleto() {
    if (!evento) return
    if (!window.confirm(`¿Cancelar el evento "${evento.nombre}" (${evento.reservas.length} espacios)?`)) return
    setError(null)
    startTransition(async () => {
      try {
        const resultado = await cancelarEventoAction(evento.id)
        if (!resultado.ok) {
          setError(resultado.error)
          return
        }
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar el evento")
      }
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-sm font-semibold text-ink">
          {esNueva ? "Nueva reserva" : evento ? "Detalle del evento" : "Detalle de la reserva"}
        </p>

        <div className="mb-4 space-y-2">
          <select
            value={espacioId}
            onChange={(e) => setEspacioId(e.target.value)}
            disabled={!esNueva}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          >
            {espacios.map((espacio) => (
              <option key={espacio.id} value={espacio.id}>
                {espacio.nombre}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="datetime-local"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              disabled={!esNueva}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
            />
            <input
              type="datetime-local"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              disabled={!esNueva}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
            />
          </div>
          <input
            value={clienteNombre}
            onChange={(e) => setClienteNombre(e.target.value)}
            placeholder="Nombre del cliente"
            disabled={!esNueva}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          />
          <input
            value={clienteTelefono}
            onChange={(e) => setClienteTelefono(e.target.value)}
            placeholder="Teléfono (opcional)"
            disabled={!esNueva}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          />
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Notas (opcional)"
            disabled={!esNueva}
            rows={2}
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action disabled:bg-canvas disabled:text-ink-muted"
          />
        </div>

        {evento && (
          <div className="mb-4 space-y-1 rounded-lg border border-line bg-canvas p-3">
            <p className="text-xs font-medium text-ink-muted">Espacios y horarios de este evento</p>
            {evento.reservas.map((pata) => (
              <p key={pata.id} className="text-sm text-ink">
                {pata.espacio.nombre} — {formatHora(pata.fechaInicio)} a {formatHora(pata.fechaFin)}
              </p>
            ))}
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
          {esNueva ? (
            <button
              type="button"
              onClick={confirmar}
              disabled={isPending || !clienteNombre}
              className="flex-1 rounded-lg bg-action py-2 text-sm font-medium text-white hover:bg-action-hover disabled:opacity-50"
            >
              Reservar
            </button>
          ) : evento ? (
            <button
              type="button"
              onClick={cancelarEventoCompleto}
              disabled={isPending}
              className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              Cancelar evento
            </button>
          ) : (
            <button
              type="button"
              onClick={cancelar}
              disabled={isPending}
              className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              Cancelar reserva
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Type-check y lint**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx tsc --noEmit -p . && npx eslint src/features/agenda/components/ReservaModal.tsx`
Expected: sin errores. Este paso también confirma que el tipo `ReservaConEspacio` ampliado sigue encajando con lo que devuelve `listReservasPorDia` (Task 2) sin necesitar cambios en `AgendaDiaria.tsx` ni en `src/app/agenda/page.tsx`.

- [ ] **Step 3: Commit**

```bash
git add src/features/agenda/components/ReservaModal.tsx
git commit -m "feat: show event legs and whole-event cancel in the reservation detail modal"
```

---

## Task 7: Verificación final

**Files:** ninguno nuevo — corre la suite completa sobre todo lo agregado en las Tasks 1-6.

- [ ] **Step 1: Suite de tests completa**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx dotenv -e .env.test -- npx vitest run`
Expected: todos los tests en verde, incluyendo `tests/agenda-eventos.test.ts` y los ya existentes de agenda/usuarios/productos/etc. Si la base de test sigue inalcanzable (ver Global Constraints), documentarlo y no marcar este step como completo hasta poder correrlo.

- [ ] **Step 2: Type-check y lint de todo el proyecto**

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx tsc --noEmit -p . && npx eslint src`
Expected: sin errores.

- [ ] **Step 3: Build de producción**

Verificar primero si hay un `next dev` corriendo en el puerto 3000 (`netstat -ano | grep ":3000"`) — si lo hay, detenerlo antes de este paso (el `prisma generate` del build falla con `EPERM` si el engine está en uso), y volver a levantarlo después con `npx dotenv -e .env -- pnpm run dev` en background.

Run: `cd "c:\Users\Lautaro\Desktop\lareserva" && npx dotenv -e .env -- pnpm run build`
Expected: `✓ Compiled successfully`, sin errores de TypeScript, rutas listadas incluyendo `/agenda`.

- [ ] **Step 4: Smoke test manual**

Con el dev server corriendo, loguearse y en `/agenda`: crear un evento de 2-3 patas en espacios distintos, confirmar que aparece en las columnas correspondientes con el nombre del evento, abrir el detalle de una pata y confirmar que lista las patas hermanas, cancelar el evento y confirmar que las 3 desaparecen de la grilla y los horarios quedan libres de nuevo.

- [ ] **Step 5: Commit final (si quedó algo suelto)**

```bash
git status --short
```

Si hay cambios sin commitear de los steps anteriores, commitearlos con un mensaje descriptivo. Si no hay nada, no crear un commit vacío.
