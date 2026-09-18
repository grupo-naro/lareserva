# Agenda de Reservas Multi-Espacio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let staff (admin y cajero) cargar y consultar reservas de los espacios del complejo (quincho, pileta, zona gamer, paintball, cancha) en un calendario diario por espacio, sin permitir dobles reservas del mismo espacio en el mismo horario.

**Architecture:** Nueva feature `src/features/agenda/` siguiendo el patrón ya establecido en el proyecto (`service.ts` con funciones puras testeadas contra la DB real, `actions.ts` con wrappers `'use server'` que resuelven el usuario vía `auth()`, `components/` para la UI). Dos modelos Prisma nuevos (`Espacio`, `Reserva`) que no tocan ninguna tabla existente. La prevención de doble reserva usa una transacción `Serializable` (mismo patrón que `abrirCaja`/`cerrarCaja`), ya que la validación es sobre filas que todavía no existen.

**Tech Stack:** Next.js 16 App Router, Server Actions, Prisma 6 + PostgreSQL (Neon), Vitest contra DB real, Tailwind v4 (tokens `--color-*` ya definidos en `globals.css`).

**Spec:** `docs/superpowers/specs/2026-09-18-agenda-reservas-design.md`

## Global Constraints

- Money/cantidades siempre como enteros exactos — no aplica acá (no hay plata en esta versión), pero las fechas SIEMPRE son objetos `Date` de JS / `DateTime` de Prisma, nunca strings comparados como texto.
- Todas las mutaciones pasan por Server Actions (`'use server'`), nunca fetch directo desde el cliente.
- Organización por features: `src/features/agenda/{service.ts,actions.ts,components/}`.
- Los tests de servicio corren contra la base de datos de test real (Postgres en Neon), no mocks — usar `dotenv -e .env.test -- vitest run <archivo>` para correr un archivo puntual.
- TDD estricto en la capa `service.ts`: test que falla primero, después la implementación mínima.
- Todo componente de UI usa los tokens de diseño ya definidos (`bg-canvas`, `bg-surface`, `border-line`, `text-ink`, `text-ink-muted`, `bg-action`, `bg-action-hover`, `text-danger`, `bg-warn-bg`, `border-warn-border`, `text-warn-text`) — no colores hardcodeados.
- Cada entidad "administrable con baja reversible" (ya establecido con `Producto.activo` y `Usuario.activo`) necesita DOS funciones de listado: una que filtra por activo (para consumo operativo — ej. columnas de la agenda) y otra que trae todo (para la pantalla de administración, donde hace falta poder reactivar). Ver `src/features/usuarios/service.ts` (`listUsuarios` trae todos) como precedente de por qué esto importa: si el listado de administración filtra por activo, un elemento desactivado se vuelve invisible e irreactivable desde la UI.

---

### Task 1: Schema — `Espacio`, `Reserva` y migración

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `tests/setup.ts`
- Create: migración vía `prisma migrate dev` (el comando genera la carpeta, no se escribe a mano)

**Interfaces:**
- Produces: modelos Prisma `Espacio` (`id`, `nombre`, `activo`, `orden`, `createdAt`, relación `reservas`) y `Reserva` (`id`, `espacioId`, `fechaInicio`, `fechaFin`, `clienteNombre`, `clienteTelefono`, `estado: EstadoReserva`, `notas`, `usuarioCreacionId`, `createdAt`), enum `EstadoReserva` (`confirmada`, `cancelada`). `Usuario` gana `reservasCreadas Reserva[]`.

- [ ] **Step 1: Agregar los modelos al schema**

Abrir `prisma/schema.prisma` y agregar, después del modelo `Usuario` (antes de `model Producto`):

```prisma
model Espacio {
  id        String   @id @default(cuid())
  nombre    String
  activo    Boolean  @default(true)
  orden     Int      @default(0)
  createdAt DateTime @default(now())

  reservas Reserva[]
}

enum EstadoReserva {
  confirmada
  cancelada
}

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
  createdAt         DateTime      @default(now())

  @@index([espacioId, fechaInicio])
}
```

Y agregar la relación inversa en `model Usuario` (junto a las otras relaciones inversas, ej. después de `cajaMovimientos`):

```prisma
  reservasCreadas    Reserva[]
```

- [ ] **Step 2: Detener cualquier proceso que tenga el puerto 3000 (bloquea el DLL de Prisma en Windows)**

Run: `netstat -ano | grep ":3000" | grep LISTENING`

Si aparece un PID, correr: `taskkill //PID <pid> //F`

- [ ] **Step 3: Generar y aplicar la migración en la base de dev**

Run: `pnpm exec prisma migrate dev --name add_agenda_espacio_reserva`

Expected: crea `prisma/migrations/<timestamp>_add_agenda_espacio_reserva/migration.sql` y termina con "Your database is now in sync with your schema." Si falla `prisma generate` al final por el mismo bloqueo de DLL de Windows, repetir Step 2 y correr `pnpm exec prisma generate` solo.

- [ ] **Step 4: Aplicar la misma migración en la base de test**

Run: `pnpm exec dotenv -e .env.test -- prisma migrate deploy`

Expected: "All migrations have been successfully applied."

- [ ] **Step 5: Agregar los modelos nuevos a la limpieza de tests**

En `tests/setup.ts`, la función `resetDb` borra todas las tablas en orden de dependencias dentro de una única `prisma.$transaction([...])`. Agregar `prisma.reserva.deleteMany()` y `prisma.espacio.deleteMany()` **antes** de `prisma.usuario.deleteMany()` (porque `Reserva` referencia tanto a `Espacio` como a `Usuario`) y **antes** de que se borre `Espacio` (porque `Reserva` lo referencia):

```ts
export async function resetDb() {
  await prisma.$transaction([
    prisma.cajaMovimiento.deleteMany(),
    prisma.cajaTurno.deleteMany(),
    prisma.pago.deleteMany(),
    prisma.comandaItem.deleteMany(),
    prisma.comanda.deleteMany(),
    prisma.movimientoStock.deleteMany(),
    prisma.recetaItem.deleteMany(),
    prisma.producto.deleteMany(),
    prisma.reserva.deleteMany(),
    prisma.espacio.deleteMany(),
    prisma.usuario.deleteMany(),
  ])
}
```

- [ ] **Step 6: Verificar tipos**

Run: `pnpm exec tsc --noEmit`

Expected: sin errores (el cliente de Prisma ya se regeneró en el Step 3/4 y ahora expone `prisma.espacio` y `prisma.reserva`).

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/migrations tests/setup.ts
git commit -m "feat: add Espacio and Reserva schema for the reservation agenda"
```

---

### Task 2: `Espacio` — CRUD en `service.ts`

**Files:**
- Create: `src/features/agenda/service.ts`
- Test: `tests/agenda-espacios.test.ts`

**Interfaces:**
- Produces: `listEspacios(): Promise<Espacio[]>` (solo activos), `listTodosLosEspacios(): Promise<Espacio[]>` (todos), `crearEspacio(input: CrearEspacioInput): Promise<Espacio>`, `actualizarEspacio(id: string, input: ActualizarEspacioInput): Promise<Espacio>`.
- Consumes: `prisma` desde `@/lib/prisma`.

- [ ] **Step 1: Escribir el test que falla**

Crear `tests/agenda-espacios.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import { listEspacios, listTodosLosEspacios, crearEspacio, actualizarEspacio } from "@/features/agenda/service"

describe("agenda/service — espacios", () => {
  it("crea un espacio", async () => {
    const espacio = await crearEspacio({ nombre: "Quincho" })
    expect(espacio.id).toBeDefined()
    expect(espacio.activo).toBe(true)
    expect(espacio.orden).toBe(0)
  })

  it("lista solo espacios activos en listEspacios, pero todos en listTodosLosEspacios", async () => {
    await crearEspacio({ nombre: "Activo" })
    const inactivo = await crearEspacio({ nombre: "Inactivo" })
    await actualizarEspacio(inactivo.id, { activo: false })

    const activos = await listEspacios()
    expect(activos.map((e) => e.nombre)).toEqual(["Activo"])

    const todos = await listTodosLosEspacios()
    expect(todos.map((e) => e.nombre).sort()).toEqual(["Activo", "Inactivo"])
  })

  it("ordena por el campo orden", async () => {
    await crearEspacio({ nombre: "Segundo", orden: 2 })
    await crearEspacio({ nombre: "Primero", orden: 1 })

    const espacios = await listEspacios()
    expect(espacios.map((e) => e.nombre)).toEqual(["Primero", "Segundo"])
  })

  it("actualiza nombre y orden", async () => {
    const espacio = await crearEspacio({ nombre: "Cancha" })
    const actualizado = await actualizarEspacio(espacio.id, { nombre: "Cancha 1", orden: 5 })
    expect(actualizado.nombre).toBe("Cancha 1")
    expect(actualizado.orden).toBe(5)
  })
})
```

- [ ] **Step 2: Verificar que falla**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-espacios.test.ts`

Expected: FAIL — `Cannot find package '@/features/agenda/service'` (el archivo todavía no existe).

- [ ] **Step 3: Implementación mínima**

Crear `src/features/agenda/service.ts`:

```ts
import { prisma } from "@/lib/prisma"

export interface CrearEspacioInput {
  nombre: string
  orden?: number
}

export interface ActualizarEspacioInput {
  nombre?: string
  orden?: number
  activo?: boolean
}

export function listEspacios() {
  return prisma.espacio.findMany({ where: { activo: true }, orderBy: { orden: "asc" } })
}

export function listTodosLosEspacios() {
  return prisma.espacio.findMany({ orderBy: { orden: "asc" } })
}

export function crearEspacio(input: CrearEspacioInput) {
  return prisma.espacio.create({ data: { nombre: input.nombre, orden: input.orden ?? 0 } })
}

export function actualizarEspacio(id: string, input: ActualizarEspacioInput) {
  return prisma.espacio.update({ where: { id }, data: input })
}
```

- [ ] **Step 4: Verificar que pasa**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-espacios.test.ts`

Expected: PASS — 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/features/agenda/service.ts tests/agenda-espacios.test.ts
git commit -m "feat: add Espacio CRUD to agenda service"
```

---

### Task 3: `Reserva` — creación con prevención de doble reserva

**Files:**
- Modify: `src/features/agenda/service.ts`
- Test: `tests/agenda-reservas.test.ts`

**Interfaces:**
- Consumes: `crearEspacio` de Task 2, `prisma` desde `@/lib/prisma`, `Prisma` (namespace de tipos/errores) desde `@prisma/client`.
- Produces: `crearReserva(input: CrearReservaInput): Promise<Reserva>` donde
  ```ts
  interface CrearReservaInput {
    espacioId: string
    fechaInicio: Date
    fechaFin: Date
    clienteNombre: string
    clienteTelefono?: string
    notas?: string
    usuarioCreacionId: string
  }
  ```
  Lanza `Error` con mensaje legible si: `fechaFin <= fechaInicio`, si hay solapamiento con otra reserva `confirmada` del mismo espacio, o si Postgres aborta la transacción por conflicto de serialización (dos reservas casi simultáneas para el mismo hueco).

- [ ] **Step 1: Escribir los tests que fallan**

Crear `tests/agenda-reservas.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearEspacio, crearReserva } from "@/features/agenda/service"

let usuarioId: string
let espacioId: string
let otroEspacioId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const espacio = await crearEspacio({ nombre: "Quincho" })
  espacioId = espacio.id
  const otro = await crearEspacio({ nombre: "Cancha" })
  otroEspacioId = otro.id
})

function fecha(horas: number, dia = 15) {
  return new Date(2026, 9, dia, horas, 0, 0, 0)
}

describe("agenda/service — crearReserva", () => {
  it("crea una reserva simple", async () => {
    const reserva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan Pérez",
      usuarioCreacionId: usuarioId,
    })
    expect(reserva.id).toBeDefined()
    expect(reserva.estado).toBe("confirmada")
  })

  it("rechaza si la fecha de fin no es posterior a la de inicio", async () => {
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(19),
        clienteNombre: "Juan Pérez",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/fin/i)
  })

  it("rechaza una reserva que se superpone exactamente con otra confirmada", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(23),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("rechaza una reserva que se superpone parcialmente al inicio", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(19),
        fechaFin: fecha(21),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("rechaza una reserva que se superpone parcialmente al final", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(22),
        fechaFin: fecha(24),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("rechaza una reserva contenida adentro de otra", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(18),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await expect(
      crearReserva({
        espacioId,
        fechaInicio: fecha(20),
        fechaFin: fecha(21),
        clienteNombre: "Segundo",
        usuarioCreacionId: usuarioId,
      })
    ).rejects.toThrow(/se superpone/i)
  })

  it("permite reservas en el mismo horario si son de espacios distintos", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    const segunda = await crearReserva({
      espacioId: otroEspacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(segunda.id).toBeDefined()
  })

  it("permite reservar el mismo horario si la reserva anterior está cancelada", async () => {
    const reserva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    await prisma.reserva.update({ where: { id: reserva.id }, data: { estado: "cancelada" } })

    const segunda = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(segunda.id).toBeDefined()
  })

  it("permite reservas consecutivas que no se solapan (una termina cuando la otra empieza)", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(18),
      fechaFin: fecha(20),
      clienteNombre: "Primero",
      usuarioCreacionId: usuarioId,
    })
    const segunda = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(22),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(segunda.id).toBeDefined()
  })
})
```

- [ ] **Step 2: Verificar que fallan**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-reservas.test.ts`

Expected: FAIL — `crearReserva is not a function` o `Cannot find name 'crearReserva'` (no exportada todavía).

- [ ] **Step 3: Implementación**

Agregar a `src/features/agenda/service.ts` (al final del archivo):

```ts
import type { Prisma } from "@prisma/client"

export interface CrearReservaInput {
  espacioId: string
  fechaInicio: Date
  fechaFin: Date
  clienteNombre: string
  clienteTelefono?: string
  notas?: string
  usuarioCreacionId: string
}

export async function crearReserva(input: CrearReservaInput) {
  if (input.fechaFin <= input.fechaInicio) {
    throw new Error("La fecha de fin debe ser posterior a la de inicio")
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const solapadas = await tx.reserva.findMany({
          where: {
            espacioId: input.espacioId,
            estado: "confirmada",
            fechaInicio: { lt: input.fechaFin },
            fechaFin: { gt: input.fechaInicio },
          },
        })
        if (solapadas.length > 0) {
          throw new Error(`Ese horario se superpone con la reserva de ${solapadas[0].clienteNombre}`)
        }

        return tx.reserva.create({
          data: {
            espacioId: input.espacioId,
            fechaInicio: input.fechaInicio,
            fechaFin: input.fechaFin,
            clienteNombre: input.clienteNombre,
            clienteTelefono: input.clienteTelefono,
            notas: input.notas,
            usuarioCreacionId: input.usuarioCreacionId,
          },
        })
      },
      { isolationLevel: "Serializable" }
    )
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") {
      throw new Error("Ese horario ya no está disponible, otra reserva lo tomó justo ahora")
    }
    throw e
  }
}
```

Mover el `import type { Prisma } from "@prisma/client"` al bloque de imports existente al principio del archivo en vez de dejarlo suelto en el medio.

- [ ] **Step 4: Verificar que pasan**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-reservas.test.ts`

Expected: PASS — 9 tests.

- [ ] **Step 5: Commit**

```bash
git add src/features/agenda/service.ts tests/agenda-reservas.test.ts
git commit -m "feat: add overlap-safe reservation creation to agenda service"
```

---

### Task 4: `Reserva` — listado por día y cancelación

**Files:**
- Modify: `src/features/agenda/service.ts`
- Modify: `tests/agenda-reservas.test.ts`

**Interfaces:**
- Consumes: `crearReserva`, `crearEspacio` de tasks anteriores.
- Produces: `listReservasPorDia(input: { fecha: Date }): Promise<(Reserva & { espacio: Espacio })[]>` (solo `confirmada`, ordenadas por `fechaInicio`, incluye reservas que empiezan un día antes y cruzan medianoche hacia el día pedido), `cancelarReserva(id: string): Promise<Reserva>`.

- [ ] **Step 1: Agregar los tests que fallan**

Agregar al final de `tests/agenda-reservas.test.ts` (mismo `describe` block, o uno nuevo — usar uno nuevo para claridad):

```ts
import { listReservasPorDia, cancelarReserva } from "@/features/agenda/service"

describe("agenda/service — listado y cancelación", () => {
  it("lista las reservas confirmadas de un día, con su espacio incluido", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas).toHaveLength(1)
    expect(reservas[0].clienteNombre).toBe("Juan")
    expect(reservas[0].espacio.nombre).toBe("Quincho")
  })

  it("no lista reservas de otro día", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0, 16) })
    expect(reservas).toHaveLength(0)
  })

  it("incluye una reserva que empieza el día anterior y cruza medianoche", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 14, 22, 0, 0, 0),
      fechaFin: new Date(2026, 9, 15, 2, 0, 0, 0),
      clienteNombre: "Trasnoche",
      usuarioCreacionId: usuarioId,
    })

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas.map((r) => r.clienteNombre)).toEqual(["Trasnoche"])
  })

  it("cancela una reserva y deja de listarse, liberando el horario", async () => {
    const reserva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Juan",
      usuarioCreacionId: usuarioId,
    })

    const cancelada = await cancelarReserva(reserva.id)
    expect(cancelada.estado).toBe("cancelada")

    const reservas = await listReservasPorDia({ fecha: fecha(0) })
    expect(reservas).toHaveLength(0)

    const nueva = await crearReserva({
      espacioId,
      fechaInicio: fecha(20),
      fechaFin: fecha(23),
      clienteNombre: "Segundo",
      usuarioCreacionId: usuarioId,
    })
    expect(nueva.id).toBeDefined()
  })
})
```

- [ ] **Step 2: Verificar que fallan**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-reservas.test.ts`

Expected: FAIL en los 4 tests nuevos — `listReservasPorDia is not a function`.

- [ ] **Step 3: Implementación**

Agregar a `src/features/agenda/service.ts`:

```ts
export interface ListReservasPorDiaInput {
  fecha: Date
}

export function listReservasPorDia({ fecha }: ListReservasPorDiaInput) {
  const desde = new Date(fecha)
  desde.setHours(0, 0, 0, 0)
  const hasta = new Date(fecha)
  hasta.setHours(23, 59, 59, 999)

  return prisma.reserva.findMany({
    where: {
      estado: "confirmada",
      fechaInicio: { lte: hasta },
      fechaFin: { gte: desde },
    },
    include: { espacio: true },
    orderBy: { fechaInicio: "asc" },
  })
}

export function cancelarReserva(id: string) {
  return prisma.reserva.update({ where: { id }, data: { estado: "cancelada" } })
}
```

- [ ] **Step 4: Verificar que pasan**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-reservas.test.ts`

Expected: PASS — 13 tests en total en el archivo.

- [ ] **Step 5: Commit**

```bash
git add src/features/agenda/service.ts tests/agenda-reservas.test.ts
git commit -m "feat: add day listing and cancellation to agenda service"
```

---

### Task 5: Conteo de reservas por día para la vista de mes

**Files:**
- Modify: `src/features/agenda/service.ts`
- Test: `tests/agenda-mes.test.ts`

**Interfaces:**
- Consumes: `crearEspacio`, `crearReserva` de tasks anteriores.
- Produces: `contarReservasPorDiaEnMes(input: { anio: number; mes: number }): Promise<Map<string, number>>` — clave `"YYYY-MM-DD"` (basada en el día de `fechaInicio`), valor = cantidad de reservas `confirmada` que empiezan ese día. `mes` es 1-12 (no 0-indexado).

- [ ] **Step 1: Escribir el test que falla**

Crear `tests/agenda-mes.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearEspacio, crearReserva, contarReservasPorDiaEnMes } from "@/features/agenda/service"

let usuarioId: string
let espacioId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const espacio = await crearEspacio({ nombre: "Quincho" })
  espacioId = espacio.id
})

describe("agenda/service — contarReservasPorDiaEnMes", () => {
  it("cuenta reservas por día dentro del mes pedido", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 5, 20, 0),
      fechaFin: new Date(2026, 9, 5, 23, 0),
      clienteNombre: "Uno",
      usuarioCreacionId: usuarioId,
    })
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 5, 10, 0),
      fechaFin: new Date(2026, 9, 5, 12, 0),
      clienteNombre: "Dos",
      usuarioCreacionId: usuarioId,
    })
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 9, 20, 10, 0),
      fechaFin: new Date(2026, 9, 20, 12, 0),
      clienteNombre: "Tres",
      usuarioCreacionId: usuarioId,
    })

    const conteo = await contarReservasPorDiaEnMes({ anio: 2026, mes: 10 })
    expect(conteo.get("2026-10-05")).toBe(2)
    expect(conteo.get("2026-10-20")).toBe(1)
    expect(conteo.get("2026-10-06")).toBeUndefined()
  })

  it("no cuenta reservas de otro mes", async () => {
    await crearReserva({
      espacioId,
      fechaInicio: new Date(2026, 10, 3, 10, 0),
      fechaFin: new Date(2026, 10, 3, 12, 0),
      clienteNombre: "Noviembre",
      usuarioCreacionId: usuarioId,
    })

    const conteo = await contarReservasPorDiaEnMes({ anio: 2026, mes: 10 })
    expect(conteo.size).toBe(0)
  })
})
```

- [ ] **Step 2: Verificar que falla**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-mes.test.ts`

Expected: FAIL — `contarReservasPorDiaEnMes is not a function`.

- [ ] **Step 3: Implementación**

Agregar a `src/features/agenda/service.ts`:

```ts
export async function contarReservasPorDiaEnMes({
  anio,
  mes,
}: {
  anio: number
  mes: number
}): Promise<Map<string, number>> {
  const desde = new Date(anio, mes - 1, 1, 0, 0, 0, 0)
  const hasta = new Date(anio, mes, 0, 23, 59, 59, 999)

  const reservas = await prisma.reserva.findMany({
    where: { estado: "confirmada", fechaInicio: { gte: desde, lte: hasta } },
    select: { fechaInicio: true },
  })

  const conteo = new Map<string, number>()
  for (const r of reservas) {
    const pad = (n: number) => String(n).padStart(2, "0")
    const clave = `${r.fechaInicio.getFullYear()}-${pad(r.fechaInicio.getMonth() + 1)}-${pad(r.fechaInicio.getDate())}`
    conteo.set(clave, (conteo.get(clave) ?? 0) + 1)
  }
  return conteo
}
```

- [ ] **Step 4: Verificar que pasa**

Run: `pnpm exec dotenv -e .env.test -- vitest run tests/agenda-mes.test.ts`

Expected: PASS — 2 tests.

- [ ] **Step 5: Commit**

```bash
git add src/features/agenda/service.ts tests/agenda-mes.test.ts
git commit -m "feat: add per-day reservation counts for the month view"
```

---

### Task 6: `actions.ts`

**Files:**
- Create: `src/features/agenda/actions.ts`

**Interfaces:**
- Consumes: `crearReserva`, `cancelarReserva`, `crearEspacio`, `actualizarEspacio`, y los tipos `CrearReservaInput`, `CrearEspacioInput`, `ActualizarEspacioInput` de `./service`.
- Produces: `crearReservaAction(input: Omit<CrearReservaInput, "usuarioCreacionId">)`, `cancelarReservaAction(id: string)`, `crearEspacioAction(input: CrearEspacioInput)`, `actualizarEspacioAction(id: string, input: ActualizarEspacioInput)`.

- [ ] **Step 1: Crear el archivo**

Crear `src/features/agenda/actions.ts`:

```ts
"use server"

import { auth } from "@/features/auth/auth"
import {
  crearReserva,
  cancelarReserva,
  crearEspacio,
  actualizarEspacio,
  type CrearReservaInput,
  type CrearEspacioInput,
  type ActualizarEspacioInput,
} from "./service"

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

async function requireAdmin() {
  const usuario = await requireUsuario()
  if (usuario.rol !== "admin") throw new Error("No autorizado")
  return usuario
}

export async function crearReservaAction(input: Omit<CrearReservaInput, "usuarioCreacionId">) {
  const usuario = await requireUsuario()
  return crearReserva({ ...input, usuarioCreacionId: usuario.id })
}

export async function cancelarReservaAction(id: string) {
  await requireUsuario()
  return cancelarReserva(id)
}

export async function crearEspacioAction(input: CrearEspacioInput) {
  await requireAdmin()
  return crearEspacio(input)
}

export async function actualizarEspacioAction(id: string, input: ActualizarEspacioInput) {
  await requireAdmin()
  return actualizarEspacio(id, input)
}
```

Nota: a diferencia de `productos`/`caja`, acá `requireUsuario` alcanza para las acciones de reserva (admin y cajero pueden cargar/cancelar reservas), y solo el CRUD de `Espacio` usa `requireAdmin`.

- [ ] **Step 2: Verificar tipos**

Run: `pnpm exec tsc --noEmit`

Expected: sin errores.

- [ ] **Step 3: Commit**

```bash
git add src/features/agenda/actions.ts
git commit -m "feat: add Server Actions for the agenda feature"
```

---

### Task 7: Navegación — grupo "Eventos"

**Files:**
- Modify: `src/features/shell/TopBar.tsx`

**Interfaces:**
- Consumes: la constante `NAV_GROUPS` ya existente en el archivo.

- [ ] **Step 1: Agregar el grupo**

En `src/features/shell/TopBar.tsx`, agregar un nuevo elemento a `NAV_GROUPS`, después del grupo `"Cantina"` y antes de `"Analíticas"`:

```ts
  {
    label: "Eventos",
    items: [
      { href: "/agenda", label: "Agenda" },
      { href: "/admin/espacios", label: "Espacios", adminOnly: true },
    ],
  },
```

- [ ] **Step 2: Verificar tipos y lint**

Run: `pnpm exec tsc --noEmit && pnpm exec eslint src`

Expected: sin errores. (Las rutas `/agenda` y `/admin/espacios` todavía no existen — no rompen el tipado de `TopBar.tsx`, que solo usa strings; van a devolver 404 hasta las Tasks 8-9, es esperado en este punto del plan.)

- [ ] **Step 3: Commit**

```bash
git add src/features/shell/TopBar.tsx
git commit -m "feat: add Eventos nav group for the agenda"
```

---

### Task 8: UI — administración de espacios

**Files:**
- Create: `src/features/agenda/components/EspacioForm.tsx`
- Create: `src/features/agenda/components/EspacioDetalleModal.tsx`
- Create: `src/features/agenda/components/EspacioList.tsx`
- Create: `src/app/admin/espacios/page.tsx`

**Interfaces:**
- Consumes: `crearEspacioAction`, `actualizarEspacioAction` de `../actions`; `listTodosLosEspacios` de `@/features/agenda/service`; `AppShell` de `@/features/shell/AppShell`; tipo `Espacio` de `@prisma/client`.

- [ ] **Step 1: Crear el formulario de alta**

Crear `src/features/agenda/components/EspacioForm.tsx`:

```tsx
"use client"

import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import { crearEspacioAction } from "../actions"

export function EspacioForm() {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function submit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      try {
        await crearEspacioAction({
          nombre: String(formData.get("nombre")),
          orden: formData.get("orden") ? Number(formData.get("orden")) : undefined,
        })
        formRef.current?.reset()
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el espacio")
      }
    })
  }

  return (
    <form ref={formRef} action={submit} className="mb-6 rounded-xl border border-line bg-surface p-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <input
          name="nombre"
          placeholder="Nombre (ej. Quincho, Cancha 2)"
          required
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
        <input
          name="orden"
          type="number"
          placeholder="Orden (opcional)"
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
        />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          {isPending ? "Guardando..." : "Agregar espacio"}
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    </form>
  )
}
```

- [ ] **Step 2: Crear el modal de edición**

Crear `src/features/agenda/components/EspacioDetalleModal.tsx`:

```tsx
"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio } from "@prisma/client"
import { actualizarEspacioAction } from "../actions"

export function EspacioDetalleModal({ espacio, onClose }: { espacio: Espacio; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [nombre, setNombre] = useState(espacio.nombre)
  const [orden, setOrden] = useState(String(espacio.orden))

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
        await actualizarEspacioAction(espacio.id, { nombre, orden: Number(orden) })
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al guardar los cambios")
      }
    })
  }

  function alternarActivo() {
    if (!window.confirm(`¿${espacio.activo ? "Desactivar" : "Reactivar"} "${espacio.nombre}"?`)) return
    setError(null)
    startTransition(async () => {
      try {
        await actualizarEspacioAction(espacio.id, { activo: !espacio.activo })
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cambiar el estado del espacio")
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Editar espacio</p>
          <span
            className={
              espacio.activo
                ? "rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted"
                : "rounded-full border border-warn-border bg-warn-bg px-2 py-0.5 text-xs text-warn-text"
            }
          >
            {espacio.activo ? "Activo" : "Inactivo"}
          </span>
        </div>

        <div className="mb-4 space-y-2">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
          <input
            type="number"
            value={orden}
            onChange={(e) => setOrden(e.target.value)}
            placeholder="Orden"
            className="w-full rounded-lg border border-line px-3 py-2 text-sm text-ink outline-none focus:border-action"
          />
        </div>

        <button
          type="button"
          onClick={guardarCambios}
          disabled={isPending}
          className="mb-4 w-full rounded-lg bg-ink py-2 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-50"
        >
          Guardar cambios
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
            onClick={alternarActivo}
            disabled={isPending}
            className="flex-1 rounded-lg border border-danger py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
          >
            {espacio.activo ? "Desactivar espacio" : "Reactivar espacio"}
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Crear la lista**

Crear `src/features/agenda/components/EspacioList.tsx`:

```tsx
"use client"

import { useState } from "react"
import type { Espacio } from "@prisma/client"
import { EspacioDetalleModal } from "./EspacioDetalleModal"

export function EspacioList({ espacios }: { espacios: Espacio[] }) {
  const [seleccionado, setSeleccionado] = useState<Espacio | null>(null)

  return (
    <div>
      <table className="w-full overflow-hidden rounded-xl border border-line bg-surface text-sm">
        <thead>
          <tr className="border-b border-line bg-canvas text-left text-ink-muted">
            <th className="p-3 font-medium">Nombre</th>
            <th className="p-3 font-medium">Orden</th>
            <th className="p-3 font-medium">Estado</th>
          </tr>
        </thead>
        <tbody>
          {espacios.map((espacio) => (
            <tr
              key={espacio.id}
              onClick={() => setSeleccionado(espacio)}
              className={`cursor-pointer border-b border-line last:border-0 hover:bg-canvas ${!espacio.activo ? "opacity-60" : ""}`}
            >
              <td className="p-3 text-ink">{espacio.nombre}</td>
              <td className="p-3 tabular-nums text-ink-muted">{espacio.orden}</td>
              <td className="p-3">
                <span
                  className={
                    espacio.activo
                      ? "rounded-full border border-line px-2 py-0.5 text-xs text-ink-muted"
                      : "rounded-full border border-warn-border bg-warn-bg px-2 py-0.5 text-xs text-warn-text"
                  }
                >
                  {espacio.activo ? "Activo" : "Inactivo"}
                </span>
              </td>
            </tr>
          ))}
          {espacios.length === 0 && (
            <tr>
              <td colSpan={3} className="p-3 text-center text-ink-muted">
                Sin espacios cargados
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {seleccionado && <EspacioDetalleModal espacio={seleccionado} onClose={() => setSeleccionado(null)} />}
    </div>
  )
}
```

- [ ] **Step 4: Crear la página**

Crear `src/app/admin/espacios/page.tsx`:

```tsx
import { listTodosLosEspacios } from "@/features/agenda/service"
import { EspacioForm } from "@/features/agenda/components/EspacioForm"
import { EspacioList } from "@/features/agenda/components/EspacioList"
import { AppShell } from "@/features/shell/AppShell"

export default async function AdminEspaciosPage() {
  const espacios = await listTodosLosEspacios()
  return (
    <AppShell requireRole="admin">
      <h1 className="mb-4 text-xl font-semibold tracking-tight text-ink">Espacios</h1>
      <EspacioForm />
      <EspacioList espacios={espacios} />
    </AppShell>
  )
}
```

- [ ] **Step 5: Verificar tipos y lint**

Run: `pnpm exec tsc --noEmit && pnpm exec eslint src`

Expected: sin errores.

- [ ] **Step 6: Commit**

```bash
git add src/features/agenda/components/EspacioForm.tsx src/features/agenda/components/EspacioDetalleModal.tsx src/features/agenda/components/EspacioList.tsx src/app/admin/espacios/page.tsx
git commit -m "feat: add admin UI for managing espacios"
```

---

### Task 9: UI — agenda diaria (vista principal)

**Files:**
- Create: `src/features/agenda/components/ReservaModal.tsx`
- Create: `src/features/agenda/components/AgendaDiaria.tsx`
- Create: `src/app/agenda/page.tsx`

**Interfaces:**
- Consumes: `crearReservaAction`, `cancelarReservaAction` de `../actions`; `listEspacios`, `listReservasPorDia` de `@/features/agenda/service`; `AppShell` de `@/features/shell/AppShell`; tipos `Espacio`, `Reserva` de `@prisma/client`.
- Produces: tipo `ReservaConEspacio = Reserva & { espacio: Espacio }`, usado también en Task 10.

- [ ] **Step 1: Crear el modal de alta/detalle de reserva**

Crear `src/features/agenda/components/ReservaModal.tsx`:

```tsx
"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { Espacio, Reserva } from "@prisma/client"
import { crearReservaAction, cancelarReservaAction } from "../actions"

export type ReservaConEspacio = Reserva & { espacio: Espacio }

export type ModalReserva =
  | { tipo: "nueva"; espacioId: string; fechaInicio: Date }
  | { tipo: "detalle"; reserva: ReservaConEspacio }

function aValorInputLocal(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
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
        await crearReservaAction({
          espacioId,
          fechaInicio: new Date(fechaInicio),
          fechaFin: new Date(fechaFin),
          clienteNombre,
          clienteTelefono: clienteTelefono || undefined,
          notas: notas || undefined,
        })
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
        await cancelarReservaAction(modal.reserva.id)
        router.refresh()
        onClose()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cancelar la reserva")
      }
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/40 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-sm font-semibold text-ink">{esNueva ? "Nueva reserva" : "Detalle de la reserva"}</p>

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

- [ ] **Step 2: Crear la grilla diaria**

Crear `src/features/agenda/components/AgendaDiaria.tsx`:

```tsx
"use client"

import { useState } from "react"
import type { Espacio } from "@prisma/client"
import { ReservaModal, type ModalReserva, type ReservaConEspacio } from "./ReservaModal"

const HORA_INICIO = 8
const HORA_FIN = 24
const PX_POR_HORA = 48

export function AgendaDiaria({
  fecha,
  espacios,
  reservas,
}: {
  fecha: string
  espacios: Espacio[]
  reservas: ReservaConEspacio[]
}) {
  const [modal, setModal] = useState<ModalReserva | null>(null)
  const horas = Array.from({ length: HORA_FIN - HORA_INICIO }, (_, i) => HORA_INICIO + i)

  function reservasDe(espacioId: string) {
    return reservas.filter((r) => r.espacioId === espacioId)
  }

  function posicion(reserva: ReservaConEspacio) {
    const inicioDelDia = new Date(`${fecha}T00:00:00`)
    inicioDelDia.setHours(HORA_INICIO, 0, 0, 0)
    const finDelDia = new Date(`${fecha}T00:00:00`)
    finDelDia.setHours(HORA_FIN, 0, 0, 0)

    const inicio = reserva.fechaInicio < inicioDelDia ? inicioDelDia : new Date(reserva.fechaInicio)
    const fin = reserva.fechaFin > finDelDia ? finDelDia : new Date(reserva.fechaFin)

    const topPx = ((inicio.getTime() - inicioDelDia.getTime()) / 3600000) * PX_POR_HORA
    const altoPx = Math.max(((fin.getTime() - inicio.getTime()) / 3600000) * PX_POR_HORA, 20)
    return { topPx, altoPx }
  }

  function abrirNueva(espacioId: string, hora: number) {
    const inicio = new Date(`${fecha}T00:00:00`)
    inicio.setHours(hora, 0, 0, 0)
    setModal({ tipo: "nueva", espacioId, fechaInicio: inicio })
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <div
        className="grid"
        style={{ gridTemplateColumns: `60px repeat(${espacios.length}, minmax(160px, 1fr))` }}
      >
        <div className="border-b border-r border-line bg-canvas" />
        {espacios.map((espacio) => (
          <div
            key={espacio.id}
            className="border-b border-r border-line bg-canvas p-2 text-center text-sm font-medium text-ink last:border-r-0"
          >
            {espacio.nombre}
          </div>
        ))}

        <div className="border-r border-line">
          {horas.map((hora) => (
            <div
              key={hora}
              style={{ height: PX_POR_HORA }}
              className="border-b border-line px-1 pt-1 text-right text-xs text-ink-muted"
            >
              {String(hora).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {espacios.map((espacio) => (
          <div key={espacio.id} className="relative border-r border-line last:border-r-0">
            {horas.map((hora) => (
              <button
                key={hora}
                type="button"
                onClick={() => abrirNueva(espacio.id, hora)}
                style={{ height: PX_POR_HORA }}
                className="block w-full border-b border-line hover:bg-canvas"
                aria-label={`Nueva reserva en ${espacio.nombre} a las ${hora}:00`}
              />
            ))}
            {reservasDe(espacio.id).map((reserva) => {
              const { topPx, altoPx } = posicion(reserva)
              return (
                <button
                  key={reserva.id}
                  type="button"
                  onClick={() => setModal({ tipo: "detalle", reserva })}
                  style={{ top: topPx, height: altoPx }}
                  className="absolute left-1 right-1 overflow-hidden rounded-lg border border-action bg-action/10 px-2 py-1 text-left text-xs text-ink"
                >
                  <p className="font-medium">{reserva.clienteNombre}</p>
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {modal && <ReservaModal modal={modal} espacios={espacios} onClose={() => setModal(null)} />}
    </div>
  )
}
```

- [ ] **Step 3: Crear la página de agenda diaria**

Crear `src/app/agenda/page.tsx`:

```tsx
import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import { listEspacios, listReservasPorDia } from "@/features/agenda/service"
import { AgendaDiaria } from "@/features/agenda/components/AgendaDiaria"

function formatFechaYMD(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function sumarDias(fechaYMD: string, dias: number) {
  const d = new Date(`${fechaYMD}T00:00:00`)
  d.setDate(d.getDate() + dias)
  return formatFechaYMD(d)
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string }>
}) {
  const { fecha } = await searchParams
  const fechaYMD = fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : formatFechaYMD(new Date())

  const [espacios, reservas] = await Promise.all([
    listEspacios(),
    listReservasPorDia({ fecha: new Date(`${fechaYMD}T00:00:00`) }),
  ])

  return (
    <AppShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Agenda — {fechaYMD}</h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/agenda?fecha=${sumarDias(fechaYMD, -1)}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            ← Anterior
          </Link>
          <Link
            href={`/agenda?fecha=${formatFechaYMD(new Date())}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Hoy
          </Link>
          <Link
            href={`/agenda?fecha=${sumarDias(fechaYMD, 1)}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Siguiente →
          </Link>
          <Link href="/agenda/mes" className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas">
            Vista mes
          </Link>
        </div>
      </div>

      {espacios.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Todavía no hay espacios cargados. Pedile a un admin que agregue uno en{" "}
          <Link href="/admin/espacios" className="text-action hover:underline">
            Espacios
          </Link>
          .
        </p>
      ) : (
        <AgendaDiaria fecha={fechaYMD} espacios={espacios} reservas={reservas} />
      )}
    </AppShell>
  )
}
```

- [ ] **Step 4: Verificar tipos y lint**

Run: `pnpm exec tsc --noEmit && pnpm exec eslint src`

Expected: sin errores.

- [ ] **Step 5: Commit**

```bash
git add src/features/agenda/components/ReservaModal.tsx src/features/agenda/components/AgendaDiaria.tsx src/app/agenda/page.tsx
git commit -m "feat: add daily agenda view with per-space columns"
```

---

### Task 10: UI — vista de mes

**Files:**
- Create: `src/app/agenda/mes/page.tsx`

**Interfaces:**
- Consumes: `contarReservasPorDiaEnMes` de `@/features/agenda/service`, `AppShell` de `@/features/shell/AppShell`.

- [ ] **Step 1: Crear la página de vista de mes**

Crear `src/app/agenda/mes/page.tsx`:

```tsx
import Link from "next/link"
import { AppShell } from "@/features/shell/AppShell"
import { contarReservasPorDiaEnMes } from "@/features/agenda/service"

function pad(n: number) {
  return String(n).padStart(2, "0")
}

export default async function AgendaMesPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string; mes?: string }>
}) {
  const { anio: anioParam, mes: mesParam } = await searchParams
  const hoy = new Date()
  const anio = anioParam ? Number(anioParam) : hoy.getFullYear()
  const mes = mesParam ? Number(mesParam) : hoy.getMonth() + 1

  const conteo = await contarReservasPorDiaEnMes({ anio, mes })

  const primerDiaSemana = new Date(anio, mes - 1, 1).getDay()
  const diasEnMes = new Date(anio, mes, 0).getDate()

  const celdas: (number | null)[] = [
    ...Array.from({ length: primerDiaSemana }, () => null),
    ...Array.from({ length: diasEnMes }, (_, i) => i + 1),
  ]

  const mesAnterior = mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 }
  const mesSiguiente = mes === 12 ? { anio: anio + 1, mes: 1 } : { anio, mes: mes + 1 }

  return (
    <AppShell>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Agenda — {anio}-{pad(mes)}
        </h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/agenda/mes?anio=${mesAnterior.anio}&mes=${mesAnterior.mes}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            ← Anterior
          </Link>
          <Link
            href={`/agenda/mes?anio=${mesSiguiente.anio}&mes=${mesSiguiente.mes}`}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-canvas"
          >
            Siguiente →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d) => (
          <div key={d} className="p-2 text-center text-xs font-medium text-ink-muted">
            {d}
          </div>
        ))}
        {celdas.map((dia, i) => {
          if (dia === null) return <div key={`vacio-${i}`} />
          const fechaYMD = `${anio}-${pad(mes)}-${pad(dia)}`
          const cantidad = conteo.get(fechaYMD) ?? 0
          return (
            <Link
              key={fechaYMD}
              href={`/agenda?fecha=${fechaYMD}`}
              className="flex h-16 flex-col rounded-lg border border-line bg-surface p-2 hover:border-action"
            >
              <span className="text-sm text-ink">{dia}</span>
              {cantidad > 0 && (
                <span className="mt-auto text-xs text-action">
                  {cantidad} reserva{cantidad === 1 ? "" : "s"}
                </span>
              )}
            </Link>
          )
        })}
      </div>
    </AppShell>
  )
}
```

- [ ] **Step 2: Verificar tipos y lint**

Run: `pnpm exec tsc --noEmit && pnpm exec eslint src`

Expected: sin errores.

- [ ] **Step 3: Commit**

```bash
git add src/app/agenda/mes/page.tsx
git commit -m "feat: add month overview view for the agenda"
```

---

### Task 11: Verificación final

**Files:** ninguno (solo verificación)

- [ ] **Step 1: Type-check completo**

Run: `pnpm exec tsc --noEmit`

Expected: sin errores.

- [ ] **Step 2: Lint completo**

Run: `pnpm exec eslint src`

Expected: sin errores.

- [ ] **Step 3: Suite de tests completa contra la DB real**

Run: `pnpm test`

Expected: todos los tests pasan, incluyendo los 19 nuevos (4 en `tests/agenda-espacios.test.ts`, 13 en `tests/agenda-reservas.test.ts`, 2 en `tests/agenda-mes.test.ts`).

- [ ] **Step 4: Smoke check manual en el navegador**

Con `pnpm dev` corriendo (matar antes cualquier proceso en el puerto 3000 si hace falta), loguearse y verificar a mano:

1. `/admin/espacios` — crear "Quincho" y "Cancha 1", confirmar que aparecen en la tabla.
2. `/agenda` — confirmar que aparecen las columnas de "Quincho" y "Cancha 1".
3. Click en un hueco horario de "Cancha 1" → se abre el modal de nueva reserva con espacio y hora pre-cargados → completar nombre → "Reservar" → el bloque aparece en la grilla.
4. Intentar crear otra reserva en "Cancha 1" que se superponga con la anterior → debe rechazarse con el mensaje de superposición.
5. Click en la reserva creada → se abre el detalle → "Cancelar reserva" → confirmar → el bloque desaparece.
6. `/agenda/mes` → confirmar que el día con la reserva (si no se canceló) muestra el contador; navegar mes anterior/siguiente.
7. Con un usuario `cajero` (no admin): confirmar que ve "Agenda" en el nav pero no "Espacios", y que `/admin/espacios` lo redirige.

- [ ] **Step 5: Commit final si hubo ajustes del smoke check**

Si el Step 4 no requirió cambios, no hay nada que commitear en este paso — el plan ya quedó reflejado en los commits de las tasks anteriores.
