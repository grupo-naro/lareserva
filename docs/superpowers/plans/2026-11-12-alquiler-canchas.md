# Alquiler de canchas de fútbol — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Calendario propio de canchas (una cancha física de 9 divisible en tres de 6) con alquileres de 1 hora, cobro en seña + resto que impacta en la caja, precios configurables y estadísticas, sin romper los eventos.

**Architecture:** Los cuatro modos de cancha (6A, 6B, 6C, 9) son `Espacio`s con `tipoCancha`. Alquileres, eventos y reservas comunes siguen siendo `Reserva`s (con un campo `tipo` explícito), así que hay un único chequeo de solapamiento, ahora consciente de la regla física 9 ↔ 6. Los pagos de alquiler son un modelo nuevo (`PagoReserva`) ligado al `CajaTurno` abierto. Nueva feature `src/features/canchas/` con el patrón del repo: `service.ts` testeable (recibe `usuarioId`), `actions.ts` con `"use server"` que resuelve sesión, `components/`.

**Tech Stack:** Next.js 16.3.5 (App Router, Server Actions), React 19, Prisma 6 + Postgres, Tailwind v4, Vitest con Postgres real (`pnpm test`).

**Spec:** `docs/superpowers/specs/2026-11-12-alquiler-canchas-design.md`

## Global Constraints

- Leer la guía relevante en `node_modules/next/dist/docs/` antes de escribir código de Next (AGENTS.md: "This is NOT the Next.js you know").
- Alquiler = siempre **1 hora en punto** (minutos/segundos = 0). Sin turnos fijos, sin precios por franja.
- Montos en centavos (`Int`), formateados con `formatCentavos` de `src/lib/format.ts`.
- Medios de pago: el enum existente `MedioPago` (`efectivo | transferencia`).
- Turnos después de medianoche pertenecen al **día anterior** ("día operativo").
- Hora de cierre configurable puede ser > 24 (25 = 01:00). Defaults: apertura 9, cierre 24.
- Cambiar precios en la configuración **no** altera `precioCentavos` de reservas existentes.
- Todo chequeo de solapamiento corre dentro de `prisma.$transaction(..., { isolationLevel: "Serializable" })`, mapeando `P2034` al mensaje existente "Ese horario ya no está disponible, otra reserva lo tomó justo ahora".
- Cancelar un alquiler no borra ni revierte sus pagos (la seña queda).
- Grilla, alta de alquiler y pagos: cualquier usuario logueado. Configuración y estadísticas: solo admin.
- Textos de UI en español rioplatense, como el resto de la app.
- Tests: `pnpm test <archivo>` (corre `dotenv -e .env.test -- vitest run`). La DB de test necesita la migración aplicada: `pnpm dotenv -e .env.test -- prisma migrate deploy`.

## Review Focus

1. **Dos personas cargan a la vez la 9 y la 6A en la misma hora** → exactamente una prevalece. Test en Task 2.
2. **Pata de evento que no está en punto (18:30–19:30 en 6B) y alquiler de la 9 a las 19** → rechazado por superposición parcial. Test en Task 2.
3. **Alquiler a las 00:00 del viernes** → aparece en la grilla del jueves y no en la del viernes. Test en Task 4.
4. **Pago mayor al saldo, pago sobre reserva cancelada, pago sin caja abierta** → rechazados con mensaje claro. Tests en Task 4.
5. **Reserva cancelada** → libera el horario (no bloquea ni a la 9 ni a las 6). Test en Task 2.

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `prisma/schema.prisma` + migración `*_canchas` | Enums `TipoCancha`, `TipoReserva`; campos nuevos; `PagoReserva`; `ConfigCanchas`; migración de datos de "Fútbol" |
| `src/features/canchas/conflictos.ts` | Regla física 9 ↔ 6 (pura) + helper de solapamiento transaccional |
| `src/features/canchas/dia-operativo.ts` | Rango de un día operativo y a qué día pertenece una fecha (pura) |
| `src/features/canchas/config.ts` | Leer/guardar `ConfigCanchas` |
| `src/features/canchas/service.ts` | Alta de alquiler, pagos, listado del día, estado de pago |
| `src/features/canchas/estadisticas.ts` | Queries de estadísticas de cancha |
| `src/features/canchas/actions.ts` | Server Actions de la feature |
| `src/features/canchas/components/*` | `CanchasGrilla`, `AlquilerModal`, `ConfigCanchasForm`, componentes de estadísticas |
| `src/app/canchas/page.tsx`, `src/app/canchas/estadisticas/page.tsx`, `src/app/admin/canchas/page.tsx` | Rutas |
| `src/features/agenda/service.ts` | Usa el helper de solapamiento; separa espacios de agenda vs todos |
| `src/features/caja/service.ts` + `CajaPanel.tsx` | Suma pagos de cancha al turno |
| `src/features/analytics/service.ts` | Excluye alquileres de las métricas de agenda |
| `src/features/shell/nav-groups.ts` | Grupo "Canchas" |
| `tests/setup.ts` | Limpiar tablas nuevas |

---

### Task 1: Esquema, migración y migración de datos

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_canchas/migration.sql` (generada y luego editada)
- Modify: `tests/setup.ts`
- Test: `tests/schema-canchas.test.ts`

**Interfaces:**
- Produces (Prisma):
  - `enum TipoCancha { seis nueve }`; `Espacio.tipoCancha TipoCancha?`
  - `enum TipoReserva { comun alquiler_cancha }`; `Reserva.tipo TipoReserva @default(comun)`; `Reserva.precioCentavos Int?`; `Reserva.pagos PagoReserva[]`; `@@index([tipo, fechaInicio])`
  - `model PagoReserva { id String @id @default(cuid()); reservaId String; reserva Reserva; medioPago MedioPago; montoCentavos Int; usuarioId String; usuario Usuario; cajaTurnoId String; cajaTurno CajaTurno; fecha DateTime @default(now()); @@index([reservaId]); @@index([cajaTurnoId]) }` (agregar las relaciones inversas en `Usuario` y `CajaTurno`)
  - `model ConfigCanchas { id String @id @default("unica"); precioSeisCentavos Int @default(0); precioNueveCentavos Int @default(0); senaSugeridaCentavos Int @default(0); horaApertura Int @default(9); horaCierre Int @default(24); updatedAt DateTime @updatedAt }`

- [ ] **Step 1: Editar `schema.prisma`** con lo de arriba.
- [ ] **Step 2: Generar la migración sin aplicarla:** `pnpm prisma migrate dev --name canchas --create-only`.
- [ ] **Step 3: Agregar al final del `migration.sql` la migración de datos** (bloque `DO $$ ... $$`):
  - Contar espacios con `lower(nombre) IN ('fútbol','futbol')`.
  - Si hay **exactamente uno**: renombrarlo a `Cancha 9`, `tipoCancha = 'nueve'`. Si hay cero o más de uno: `RAISE WARNING 'No se encontró un único espacio "Fútbol"; se crea Cancha 9 nueva y no se migran reservas'` y crear `Cancha 9` nueva.
  - Insertar `Cancha 6A`, `Cancha 6B`, `Cancha 6C` con `tipoCancha = 'seis'` (ids con `gen_random_uuid()::text` o `md5(random()::text)`; `orden` 100–103 para que queden al final).
  - Insertar la fila `ConfigCanchas` con id `'unica'` y defaults.
  - Las reservas viejas quedan en el espacio renombrado con `tipo = 'comun'` (default) — no se tocan.
- [ ] **Step 4: Aplicar:** `pnpm prisma migrate dev` y `pnpm dotenv -e .env.test -- prisma migrate deploy`. Expected: ambas sin error.
- [ ] **Step 5: Actualizar `resetDb`** en `tests/setup.ts`: borrar `pagoReserva` antes que `cajaTurno` y `reserva`, y `configCanchas`.
- [ ] **Step 6: Test de esquema** `tests/schema-canchas.test.ts`:

```ts
it("una reserva nueva es tipo comun sin precio por defecto", ...) // expect(r.tipo).toBe("comun"); expect(r.precioCentavos).toBeNull()
it("un PagoReserva se vincula a reserva y caja turno", ...)       // crear y leer con include
```

- [ ] **Step 7: Correr** `pnpm test tests/schema-canchas.test.ts` → PASS; `pnpm test` completo → PASS (nada existente roto).
- [ ] **Step 8: Commit** `feat(canchas): schema, pagos de reserva y config de canchas`.

---

### Task 2: Regla de solapamiento 9 ↔ 6

**Files:**
- Create: `src/features/canchas/conflictos.ts`
- Modify: `src/features/agenda/service.ts` (`crearReserva`, `crearEvento`)
- Test: `tests/canchas-conflictos.test.ts`

**Interfaces:**
- Produces:
  - `espaciosQueChocan(espacio: Pick<Espacio, "id" | "tipoCancha">, canchas: Pick<Espacio, "id" | "tipoCancha">[]): string[]` — pura. Espacio normal → `[espacio.id]`. Una 6 → `[ella, la(s) 9]`. La 9 → `[la 9, todas las 6]`.
  - `buscarSolapada(tx: Prisma.TransactionClient, espacioId: string, inicio: Date, fin: Date): Promise<Reserva | null>` — carga el espacio, si tiene `tipoCancha` carga todos los espacios con `tipoCancha != null` (activos o no), aplica `espaciosQueChocan` y busca una reserva `confirmada` en esos ids con `fechaInicio < fin && fechaFin > inicio`.
- Consumes: Task 1 (`tipoCancha`).

- [ ] **Step 1: Tests que fallan** (crear espacios 6A/6B/6C con `tipoCancha: "seis"` y 9 con `"nueve"` vía `prisma.espacio.create`; usar `crearEvento` para las altas que deben chequear solapamiento y `prisma.reserva.create` para sembrar reservas previas — **no** `crearReserva`, porque Task 4 la hace rechazar espacios de cancha; los alquileres llegan en Task 4):

```ts
it("espaciosQueChocan: la 9 choca con las tres 6; una 6 solo con sí misma y la 9")
it("reserva en la 9 bloquea una pata de evento en 6A a la misma hora")        // rejects.toThrow(/superpone/)
it("pata de evento en 6A bloquea la 9 a la misma hora")
it("6A y 6B a la misma hora conviven")
it("pata 18:30–19:30 en 6B bloquea la 9 de 19 a 20")                          // Review Focus 2
it("una reserva cancelada en la 9 no bloquea 6A")                             // Review Focus 5
it("dos altas simultáneas (9 y 6A, misma hora) — exactamente una se crea")    // Review Focus 1: Promise.allSettled, 1 fulfilled + 1 rejected
```

- [ ] **Step 2: Correr** `pnpm test tests/canchas-conflictos.test.ts` → FAIL.
- [ ] **Step 3: Implementar** `conflictos.ts` y reemplazar los dos `tx.reserva.findMany` de solapamiento en `agenda/service.ts` por `buscarSolapada` (mismo mensaje de error con `clienteNombre`).
- [ ] **Step 4: Correr** el test nuevo y `pnpm test tests/agenda-*.test.ts` → PASS.
- [ ] **Step 5: Commit** `feat(canchas): regla de solapamiento entre cancha de 9 y canchas de 6`.

---

### Task 3: Día operativo y configuración

**Files:**
- Create: `src/features/canchas/dia-operativo.ts`, `src/features/canchas/config.ts`
- Test: `tests/canchas-config.test.ts`

**Interfaces:**
- Produces:
  - `rangoDiaOperativo(fechaYMD: string, horaApertura: number, horaCierre: number): { desde: Date; hasta: Date }` — `desde` = fecha a `horaApertura`:00, `hasta` = fecha a `horaCierre`:00 (con rollover de `setHours`, como `AgendaDiaria`). Hora local del server, mismo criterio que `src/app/agenda/page.tsx`.
  - `diaOperativoDe(fecha: Date, horaCierre: number): string` (YYYY-MM-DD) — si `horaCierre > 24` y la hora de `fecha` < `horaCierre - 24`, devuelve el día anterior.
  - `interface ConfigCanchasData { precioSeisCentavos: number; precioNueveCentavos: number; senaSugeridaCentavos: number; horaApertura: number; horaCierre: number }`
  - `getConfigCanchas(): Promise<ConfigCanchasData>` — lee la fila `"unica"`; si no existe devuelve defaults (0, 0, 0, 9, 24) sin crearla.
  - `guardarConfigCanchas(input: ConfigCanchasData): Promise<ConfigCanchasData>` — upsert. Valida: montos enteros ≥ 0; `0 ≤ horaApertura ≤ 23`; `horaApertura < horaCierre ≤ 30`. Errores: `"Los montos no pueden ser negativos"`, `"El horario de cierre tiene que ser posterior a la apertura"`.

- [ ] **Step 1: Tests que fallan:**

```ts
it("rangoDiaOperativo('2026-11-12', 9, 25) va del 12 9:00 al 13 1:00")
it("diaOperativoDe(13/11 00:30, 25) === '2026-11-12'; diaOperativoDe(13/11 00:30, 24) === '2026-11-13'")
it("getConfigCanchas sin fila devuelve defaults 9 a 24")
it("guardarConfigCanchas persiste y rechaza cierre <= apertura")
```

- [ ] **Step 2: Correr** `pnpm test tests/canchas-config.test.ts` → FAIL.
- [ ] **Step 3: Implementar** ambos archivos.
- [ ] **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat(canchas): día operativo y configuración de precios/horario`.

---

### Task 4: Alquileres y pagos (service)

**Files:**
- Create: `src/features/canchas/service.ts`
- Modify: `src/features/agenda/service.ts` (`crearReserva` rechaza espacios de cancha)
- Test: `tests/canchas-alquileres.test.ts`

**Interfaces:**
- Consumes: `buscarSolapada` (Task 2), `getConfigCanchas`, `rangoDiaOperativo` (Task 3), `getCajaAbierta` (`src/features/caja/service.ts`).
- Produces:
  - `crearAlquiler(input: { espacioId: string; fechaInicio: Date; clienteNombre: string; clienteTelefono?: string; notas?: string; precioCentavos?: number; usuarioCreacionId: string }): Promise<Reserva>` — valida espacio con `tipoCancha` y activo (`"Ese espacio no es una cancha"`), `fechaInicio` en punto (`"Los alquileres empiezan en hora en punto"`), nombre no vacío. `fechaFin = inicio + 1h`. Precio: el pasado o el de config según `tipoCancha`. `tipo: "alquiler_cancha"`. Solapamiento con `buscarSolapada` en tx `Serializable`.
  - `registrarPagoReserva(input: { reservaId: string; medioPago: MedioPago; montoCentavos: number; usuarioId: string }): Promise<PagoReserva>` — en tx: reserva `alquiler_cancha` y `confirmada` (`"La reserva está cancelada"`); caja abierta (`"Abrí la caja antes de registrar un pago"`), guarda su `cajaTurnoId`; monto > 0; monto ≤ saldo (`"El pago supera el saldo pendiente"`).
  - `type EstadoPago = "sin_sena" | "senada" | "pagada"`; `estadoPago(precioCentavos: number, pagadoCentavos: number): EstadoPago` — pura (`pagado === 0` → sin_sena; `pagado >= precio` → pagada; si no, senada).
  - `type ReservaCancha = Reserva & { espacio: Espacio; evento: Evento | null; pagos: PagoReserva[]; pagadoCentavos: number; estadoPago: EstadoPago | null }` (`estadoPago` null si no es alquiler).
  - `getDiaCanchas(fechaYMD: string): Promise<{ config: ConfigCanchasData; canchas: Espacio[]; reservas: ReservaCancha[] }>` — `canchas` = espacios activos con `tipoCancha` ordenados por `orden`; `reservas` = todas las `confirmada` (alquiler, evento o común) sobre esos espacios que se superponen con `rangoDiaOperativo`.
  - `cancelarAlquiler` no hace falta: se reusa `cancelarReserva(id)` de agenda.
- `crearReserva` (agenda): si el espacio tiene `tipoCancha`, lanzar `"Los alquileres de cancha se cargan desde Canchas"`.

- [ ] **Step 1: Tests que fallan** (con `abrirCaja` del service de caja y `guardarConfigCanchas` con 6 = 3000000, 9 = 7000000, seña = 1000000):

```ts
it("crearAlquiler en 6A toma el precio de la 6 y dura 1 hora")      // precioCentavos 3000000, fin - inicio === 3600000, tipo alquiler_cancha
it("crearAlquiler en la 9 toma el precio de la 9; un precio pasado a mano lo reemplaza")
it("cambiar la config después no cambia el precio de un alquiler existente")
it("rechaza inicio a y media y espacios que no son cancha")
it("crearReserva común sobre una cancha es rechazada")
it("seña + resto deja la reserva pagada; estadoPago pasa sin_sena → senada → pagada")
it("rechaza pago mayor al saldo")                                      // Review Focus 4
it("rechaza pago sobre reserva cancelada")                             // Review Focus 4
it("rechaza pago sin caja abierta")                                    // Review Focus 4
it("cancelar conserva los pagos")
it("getDiaCanchas: alquiler a las 00:00 del 13 (cierre 25) aparece el 12 y no el 13")  // Review Focus 3
it("getDiaCanchas incluye la pata de evento sobre 6B con su evento")
```

- [ ] **Step 2: Correr** `pnpm test tests/canchas-alquileres.test.ts` → FAIL.
- [ ] **Step 3: Implementar** `service.ts` y el guard en `crearReserva`. Mapear `P2034` igual que agenda.
- [ ] **Step 4: Correr** el test nuevo y `pnpm test tests/agenda-*.test.ts` → PASS (si algún test de agenda usaba un espacio de cancha con `crearReserva`, no debería: allí los espacios no tienen `tipoCancha`).
- [ ] **Step 5: Commit** `feat(canchas): alta de alquiler, pagos y vista del día`.

---

### Task 5: Caja suma los pagos de cancha

**Files:**
- Modify: `src/features/caja/service.ts` (`calcularResumenTurno`), `src/features/caja/components/CajaPanel.tsx`
- Test: `tests/caja.test.ts`

**Interfaces:**
- Produces: `ResumenTurno` gana `canchasEfectivoCentavos: number` y `canchasTransferenciaCentavos: number` (suma de `PagoReserva` con `cajaTurnoId` del turno, **incluye reservas canceladas**). `efectivoEsperadoCentavos = montoInicial + ventasEfectivo + canchasEfectivo − egresos`.
- Consumes: `registrarPagoReserva` (Task 4) en el test.

- [ ] **Step 1: Test que falla** en `tests/caja.test.ts`:

```ts
it("suma los pagos de cancha del turno al efectivo esperado y los informa aparte")
// abrir caja 500000; alquiler 6A; pago 1000000 efectivo + 2000000 transferencia
// resumen.canchasEfectivoCentavos === 1000000; canchasTransferenciaCentavos === 2000000
// efectivoEsperadoCentavos === 1500000
```

- [ ] **Step 2: Correr** `pnpm test tests/caja.test.ts` → FAIL.
- [ ] **Step 3: Implementar** y mostrar en `CajaPanel` dos líneas "Canchas — efectivo" / "Canchas — transferencia" separadas de las de cantina.
- [ ] **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat(caja): incluir cobros de canchas en el turno`.

---

### Task 6: Estadísticas de cancha y exclusión en analíticas de agenda

**Files:**
- Create: `src/features/canchas/estadisticas.ts`
- Modify: `src/features/analytics/service.ts` (`getReservasPorDia`, `getOcupacionPorEspacio`, `getTasaCancelacion`: agregar `tipo: { not: "alquiler_cancha" }`)
- Test: `tests/canchas-estadisticas.test.ts`, `tests/analytics.test.ts`

**Interfaces:**
- Consumes: `RangoFechas` de `src/features/analytics/service.ts`; Task 4 para armar datos.
- Produces (todas sobre `tipo = alquiler_cancha`):
  - `getFacturacionCanchasPorMes(rango: RangoFechas): Promise<{ mes: string /* YYYY-MM */; totalCentavos: number }[]>` — suma `PagoReserva` por `fecha` de pago (incluye canceladas: la seña entró).
  - `getHorariosMasUsados(rango: RangoFechas): Promise<{ hora: number; cantidad: number }[]>` — confirmadas, por hora local de `fechaInicio`, ordenado por cantidad desc.
  - `getAlquileresPorCancha(rango: RangoFechas): Promise<{ espacioId: string; nombre: string; cantidad: number }[]>` — confirmadas, por espacio (la 9 es su propia categoría).
  - `getCancelacionesCanchas(rango: RangoFechas): Promise<{ confirmadas: number; canceladas: number }>` — por `fechaInicio`.

- [ ] **Step 1: Tests que fallan:**

```ts
it("facturación por mes suma pagos por fecha de pago, incluida la seña de una cancelada")
it("horarios más usados ignora canceladas y eventos")
it("alquileres por cancha cuenta la 9 aparte")
it("cancelaciones cuenta solo alquileres")
// en tests/analytics.test.ts:
it("las métricas de agenda no cuentan alquileres de cancha")
```

- [ ] **Step 2: Correr** ambos archivos → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr** → PASS.
- [ ] **Step 5: Commit** `feat(canchas): estadísticas de alquileres; excluirlos de analíticas de agenda`.

---

### Task 7: Server Actions y separación agenda / canchas

**Files:**
- Create: `src/features/canchas/actions.ts`
- Modify: `src/features/agenda/service.ts` (nueva `listEspaciosAgenda`), `src/app/agenda/page.tsx`

**Interfaces:**
- Produces (`"use server"`, mismo `ActionResult<T>` y patrón `requireUsuario`/`requireAdmin` que `src/features/agenda/actions.ts`):
  - `crearAlquilerAction(input: Omit<Parameters<typeof crearAlquiler>[0], "usuarioCreacionId">)` — usuario
  - `registrarPagoReservaAction(input: Omit<..., "usuarioId">)` — usuario
  - `cancelarAlquilerAction(id: string)` — usuario (llama `cancelarReserva`)
  - `guardarConfigCanchasAction(input: ConfigCanchasData)` — admin
  - Cada mutación hace `revalidatePath("/canchas")` (verificar API de revalidación en la doc de Next del repo).
  - `listEspaciosAgenda()` en agenda service: activos con `tipoCancha: null`.
- En `src/app/agenda/page.tsx`: las columnas de `AgendaDiaria` y el `ReservaModal` reciben `listEspaciosAgenda()`; `NuevoEventoBoton` sigue recibiendo `listEspacios()` (todos, incluidas las canchas).

- [ ] **Step 1: Implementar** actions y el cambio de agenda.
- [ ] **Step 2: Verificar** `pnpm lint` y `pnpm exec tsc --noEmit` → sin errores; `pnpm test` → PASS.
- [ ] **Step 3: Commit** `feat(canchas): server actions; agenda deja de mostrar columnas de cancha`.

---

### Task 8: Pantalla "Canchas" (grilla + modal)

**Files:**
- Create: `src/app/canchas/page.tsx`, `src/features/canchas/components/CanchasGrilla.tsx`, `src/features/canchas/components/AlquilerModal.tsx`
- Modify: `src/features/shell/nav-groups.ts`

**Interfaces:**
- Consumes: `getDiaCanchas` (Task 4), actions (Task 7), `estadoPago`.

Requisitos (de la spec y el boceto elegido, opción A en `.superpowers/brainstorm/205-1794500606/content/grilla-canchas.html`):
- Página con `?fecha=YYYY-MM-DD`, navegación Anterior / Hoy / Siguiente + `SelectorFecha` (reusar el de agenda), título "Canchas — {fecha}".
- Grilla: filas por hora de `config.horaApertura` a `config.horaCierre` (etiqueta `hora % 24`), **tres columnas 6A/6B/6C** (las canchas `seis` por `orden`). Bloques posicionados en absoluto como en `AgendaDiaria.posicion`, con `left/width` por columna; una reserva sobre la `nueve` ocupa las tres columnas.
- Colores distinguibles con tokens de `globals.css`: alquiler de 6, alquiler de 9, evento (muestra nombre del evento), reserva común; badge de estado de pago en alquileres (sin seña / señada / pagada).
- Tocar una celda libre abre `AlquilerModal` modo nuevo con cancha y hora; el modal permite cambiar a "Cancha 9 (entera)" — deshabilitado si alguna 6 está ocupada en esa hora. Campos: nombre, teléfono, notas, precio (prellenado de config según tipo, editable). Al guardar, ofrece registrar la seña ahí mismo (monto prellenado con `senaSugeridaCentavos`, medio de pago) — si no hay caja abierta, mostrar el error de la action sin perder la reserva creada.
- Tocar un alquiler abre el modal en modo detalle: datos, precio, lista de pagos, saldo, botón "Registrar pago" (monto prellenado con el saldo), "Cancelar reserva" con confirmación. Tocar un evento o reserva común muestra solo info (nombre, horario, "Evento: …").
- Nav: grupo nuevo `{ label: "Canchas", items: [{ href: "/canchas", label: "Calendario", descripcion: "Alquilar las canchas de fútbol por hora." }, { href: "/canchas/estadisticas", label: "Estadísticas", descripcion: "Facturación y uso de las canchas.", adminOnly: true }, { href: "/admin/canchas", label: "Configuración", descripcion: "Precios, seña y horario de las canchas.", adminOnly: true }] }`, ubicado después de "Eventos".

- [ ] **Step 1: Implementar** página, grilla, modal y nav.
- [ ] **Step 2: Verificar** `pnpm lint`, `pnpm exec tsc --noEmit` → limpio.
- [ ] **Step 3: Probar en el navegador** (skill `run`): alquilar 6A 21:00, ver la 9 deshabilitada a las 21; alquilar la 9 a las 22 y verla ocupando tres columnas; registrar seña y resto (con caja abierta) y ver el badge pasar a "pagada"; cancelar y ver el hueco libre; crear un evento con pata en 6B y verlo en la grilla.
- [ ] **Step 4: Commit** `feat(canchas): calendario de canchas con alta, cobro y cancelación`.

---

### Task 9: Configuración y estadísticas (pantallas admin)

**Files:**
- Create: `src/app/admin/canchas/page.tsx`, `src/features/canchas/components/ConfigCanchasForm.tsx`, `src/app/canchas/estadisticas/page.tsx` (+ componentes simples en `src/features/canchas/components/`)

**Interfaces:**
- Consumes: `getConfigCanchas`, `guardarConfigCanchasAction` (Tasks 3, 7), funciones de `estadisticas.ts` (Task 6).

Requisitos:
- Ambas páginas redirigen/deniegan a no-admin igual que `src/app/admin/analiticas/page.tsx`.
- Config: inputs en pesos (convertir a centavos como `CajaPanel`), hora apertura y cierre (cierre admite 25–30 mostrado como "01:00 (día siguiente)").
- Estadísticas: selector de mes `?mes=YYYY-MM` (default mes actual). Tiles: facturado en el mes, alquileres, canceladas. Barras de facturación de los últimos 6 meses. Lista de horarios más usados y de alquileres por cancha del mes. Reusar el estilo de `StatTile` / listas de `src/features/analytics/components/`.

- [ ] **Step 1: Implementar.**
- [ ] **Step 2: Verificar** `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test` → limpio/PASS.
- [ ] **Step 3: Probar en el navegador:** cambiar precios y ver que un alquiler nuevo los toma y uno viejo no; ver las estadísticas del mes con los datos cargados en Task 8.
- [ ] **Step 4: Commit** `feat(canchas): configuración y estadísticas de canchas`.
