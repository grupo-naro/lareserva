# Reserva pública de canchas — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página pública `/reservar` donde cualquiera reserva una cancha por hora con nombre y teléfono, sin seña; la reserva entra a la grilla del personal marcada "Web".

**Architecture:** Se reusa `crearAlquiler` (regla 9/6, choques, transacción serializable) agregándole `origen` y usuario opcional. Un módulo de disponibilidad calcula horarios libres por cancha; un servicio `reservarCanchaWeb` valida lo propio de la web (teléfono, ventana de días, horario del complejo, tope por teléfono). La página es Server Component con `?dia=YYYY-MM-DD`; solo el formulario es cliente y llama a una server action pública.

**Tech Stack:** Next.js 16.3 (App Router, Server Actions — leer `node_modules/next/dist/docs/` antes de codear), Prisma 6 + Postgres, zod, Tailwind v4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-13-reserva-publica-canchas-design.md`

## Global Constraints

- Tests: `pnpm test <archivo>` contra la base Docker de `.env.test` (contenedor `lareserva-test-db`, tiene que estar corriendo). **Nunca** usar `.env` (producción) para tests ni migraciones.
- Migraciones: generar con `pnpm prisma migrate diff --from-schema-datamodel <schema-anterior> --to-schema-datamodel prisma/schema.prisma --script --output prisma/migrations/20261213120000_reserva_web/migration.sql` (sacar el schema anterior con `git show HEAD:prisma/schema.prisma > schema-old.tmp.prisma`, borrarlo después). Aplicar en test con `pnpm dotenv -e .env.test -- prisma migrate deploy`.
- Textos en español rioplatense ("Reservá", "Ingresá").
- Estilo visual de la landing: componentes y tokens de `src/features/landing/` (asfalto, cubierta, hueso, chaleco, tipografías Big Shoulders/Archivo), mobile primero.
- Días reservables: hoy (día operativo) + 14 siguientes = 15 días.
- Tope: 2 reservas web futuras confirmadas por teléfono.
- Precio 0 → no se muestra precio.
- Zona horaria: el servidor corre con `TZ=America/Argentina/Buenos_Aires` (ya documentado); el código usa hora local como el resto del módulo canchas.
- Cerrar cada tarea con `pnpm lint` y `pnpm tsc --noEmit` limpios.

## Review Focus

1. **Turnos después de medianoche** (cierre 25 = 01:00): el turno 00:00 pertenece al día operativo anterior y aparece en la lista de ese día; a las 00:30 "hoy" sigue siendo el día anterior.
2. **Dos personas toman el mismo horario**: la segunda ve "Ese horario ya no está disponible…" y la lista se actualiza sin ese horario.
3. **Teléfonos con formatos reales**: `11 2345-6789`, `+54 9 11 2345 6789`, `011 2345 6789` se aceptan y quedan guardados igual (`5491123456789`); `15 2345 6789` se rechaza con mensaje claro.
4. **Tope por teléfono**: solo cuentan reservas web, futuras y confirmadas; una cancelada o una ya jugada libera el cupo.
5. **Inicio manipulado** (enviado a mano a la action): minutos ≠ 0, fuera del horario del complejo, más allá de 15 días o en el pasado → rechazo sin crear nada.

---

### Task 1: Origen de la reserva y usuario opcional

**Files:**
- Modify: `prisma/schema.prisma` (model `Reserva`, nuevo enum)
- Create: `prisma/migrations/20261213120000_reserva_web/migration.sql`
- Modify: `src/features/canchas/service.ts` (`CrearAlquilerInput`, `crearAlquiler`)
- Modify: `src/features/canchas/actions.ts` (`crearAlquilerAction`: el personal no elige origen)
- Modify: `src/features/canchas/components/CanchasGrilla.tsx` (etiqueta "Web")
- Test: `tests/canchas-alquileres.test.ts`

**Interfaces:**
- Produces: `enum OrigenReserva { interno web }`; `Reserva.origen OrigenReserva @default(interno)`; `Reserva.usuarioCreacionId String?` (relación opcional).
- Produces: `CrearAlquilerInput` = campos actuales con `usuarioCreacionId?: string` y `origen?: OrigenReserva` (default `"interno"`).

- [ ] **Step 1: Tests que fallan** en `tests/canchas-alquileres.test.ts`:
  - `crea un alquiler web sin usuario` → `crearAlquiler({ espacioId: seisA, fechaInicio: hora(19), clienteNombre: "Ana", clienteTelefono: "5491123456789", origen: "web" })` devuelve `origen === "web"`, `usuarioCreacionId === null`, `precioCentavos === 3000000`.
  - `un alquiler interno sin usuario se rechaza` → `crearAlquiler({ espacioId: seisA, fechaInicio: hora(19), clienteNombre: "Ana" })` rechaza con `"Falta el usuario que carga el alquiler"`.
  - `por defecto el origen es interno` → el helper `alquiler(seisA, hora(19))` existente devuelve `origen === "interno"`.
- [ ] **Step 2:** `pnpm test tests/canchas-alquileres.test.ts` → FAIL (falta `origen`).
- [ ] **Step 3:** Schema + migración (ver Global Constraints) + aplicar en test. En `crearAlquiler`: `origen = input.origen ?? "interno"`; si `origen === "interno"` y no hay `usuarioCreacionId`, lanzar el error de arriba; guardar `origen` y `usuarioCreacionId ?? null`. `crearAlquilerAction` pasa a recibir `Omit<CrearAlquilerInput, "usuarioCreacionId" | "origen">`.
- [ ] **Step 4:** En `CanchasGrilla.tsx`, junto al nombre del cliente, si `reserva.origen === "web"` mostrar un chip chico con el texto `Web` (mismo tamaño que `BadgeEstadoPago`).
- [ ] **Step 5:** `pnpm test` completo → PASS (nada más se rompió por el usuario opcional); `pnpm lint`, `pnpm tsc --noEmit` limpios.
- [ ] **Step 6: Commit** `feat(canchas): origen de la reserva (interno/web) y usuario opcional`

### Task 2: Disponibilidad pública

**Files:**
- Create: `src/features/canchas/disponibilidad.ts`
- Test: `tests/canchas-disponibilidad.test.ts`

**Interfaces:**
- Consumes: `getConfigCanchas`, `rangoDiaOperativo`, `diaOperativoDe`, `espaciosQueChocan`.
- Produces:
  ```ts
  export const DIAS_RESERVABLES = 15
  export function diasReservables(ahora: Date, horaCierre: number): string[] // YMD, empieza en diaOperativoDe(ahora, horaCierre)
  export interface HorarioLibre { inicioISO: string; etiqueta: string } // etiqueta "19:00"
  export interface CanchaDisponible {
    id: string; nombre: string; tipoCancha: "seis" | "nueve"
    precioCentavos: number; horarios: HorarioLibre[]
  }
  export async function horariosLibres(fechaYMD: string, ahora?: Date): Promise<CanchaDisponible[]>
  ```
  Orden de canchas: el de `Espacio.orden`. Horas: cada hora en punto desde `horaApertura` hasta `horaCierre - 1` del día operativo (las ≥ 24 caen en el día siguiente), libre si ninguna reserva `confirmada` de `espaciosQueChocan(cancha)` se superpone con `[inicio, inicio+1h)` y `inicio > ahora`. Una sola consulta de reservas para el día.

- [ ] **Step 1: Tests que fallan** (mismo `beforeEach` que `canchas-alquileres.test.ts`: 6A, 6B, 6C, 9, apertura 9, cierre 25, precios 3000000/7000000; `ahora` fijo `new Date(2026, 9, 14, 12)`):
  - `ofrece todas las horas de un día vacío` → para `"2026-10-15"` cada cancha tiene 16 horarios, la primera etiqueta `"09:00"`, la última `"00:00"` con `inicioISO` del 16/10 00:00 local.
  - `una 6 alquilada bloquea esa 6 y la 9, no las otras 6` → alquiler en 6A 19:00: falta `"19:00"` en 6A y 9; está en 6B y 6C.
  - `la 9 alquilada bloquea las tres 6`.
  - `un evento ocupa la cancha` → reserva `comun` confirmada sobre 6B de 18 a 21 (con `crearReserva` de agenda): 6B y 9 sin 18/19/20.
  - `una reserva cancelada no ocupa`.
  - `no ofrece horas pasadas` → `horariosLibres("2026-10-14", new Date(2026, 9, 14, 12, 30))` arranca en `"13:00"`.
  - `trae el precio por tipo` → 6A `3000000`, 9 `7000000`.
  - `diasReservables` → con `ahora = new Date(2026, 9, 15, 0, 30)` y cierre 25 devuelve 15 días empezando en `"2026-10-14"`; con cierre 24 empieza en `"2026-10-15"`.
- [ ] **Step 2:** `pnpm test tests/canchas-disponibilidad.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `disponibilidad.ts`.
- [ ] **Step 4:** Test → PASS; lint/tsc limpios.
- [ ] **Step 5: Commit** `feat(canchas): horarios libres para la reserva pública`

### Task 3: Servicio y action de reserva web

**Files:**
- Create: `src/features/canchas/reserva-web.ts`
- Create: `src/features/canchas/actions-publicas.ts` (`"use server"`, sin `auth()`)
- Test: `tests/canchas-reserva-web.test.ts`

**Interfaces:**
- Consumes: `crearAlquiler` (Task 1, `origen: "web"`), `diasReservables` (Task 2), `getConfigCanchas`, `rangoDiaOperativo`, `diaOperativoDe`, `normalizarNumeroAR` (`src/features/bot/numeros.ts`).
- Produces:
  ```ts
  // reserva-web.ts
  export const TOPE_RESERVAS_WEB = 2
  export function normalizarTelefonoWeb(entrada: string): string | null // quita un 0 inicial de 11 dígitos y delega en normalizarNumeroAR
  export interface ReservaWebInput { espacioId: string; inicioISO: string; nombre: string; telefono: string }
  export interface ReservaWebResumen { cancha: string; dia: string; hora: string } // dia "sábado 14/11", hora "19:00"
  export async function reservarCanchaWeb(input: ReservaWebInput, ahora?: Date): Promise<ReservaWebResumen>
  // actions-publicas.ts
  export async function reservarCanchaWebAction(input: ReservaWebInput & { sitioWeb?: string }):
    Promise<{ ok: true; data: ReservaWebResumen } | { ok: false; error: string }>
  ```

Mensajes exactos de `reservarCanchaWeb`:
- nombre (trim) con menos de 2 o más de 80 caracteres → `"Ingresá tu nombre"`
- teléfono inválido → `"Ingresá un celular válido con código de área (ej: 11 2345 6789)"`
- `inicioISO` inválido, minutos ≠ 0, `<= ahora`, o su día operativo fuera de `diasReservables(ahora, cierre)` → `"Ese horario no se puede reservar desde la web"`
- turno fuera de `rangoDiaOperativo` de su día → mismo mensaje
- ya hay `TOPE_RESERVAS_WEB` reservas con `origen: "web"`, `estado: "confirmada"`, `clienteTelefono` = normalizado y `fechaInicio > ahora` → `"Ya tenés 2 reservas hechas desde la web. Para otra, escribinos por WhatsApp."`
- errores de `crearAlquiler` (choque, cancha inexistente) → `"Ese horario ya no está disponible. Elegí otro."`

La action: valida con zod (strings, largos máximos), si `sitioWeb` (campo trampa) viene con texto devuelve `{ ok: true, data: { cancha: "", dia: "", hora: "" } }` sin crear nada; si no, llama al servicio, hace `revalidatePath("/canchas")` y `revalidatePath("/reservar")`, y devuelve el error como `{ ok: false, error }`.

- [ ] **Step 1: Tests que fallan** (mismo `beforeEach` de canchas; `ahora = new Date(2026, 9, 14, 12)`):
  - `reserva y guarda teléfono normalizado y origen web` → `"11 2345-6789"` queda `"5491123456789"`, `origen "web"`, resumen `{ cancha: "6A", hora: "19:00" }`.
  - `acepta +54 9 y 0 inicial` → `normalizarTelefonoWeb("+54 9 11 2345 6789")` y `("011 2345 6789")` → `"5491123456789"`; `("15 2345 6789")` → `null`.
  - `rechaza nombre vacío` / `rechaza teléfono inválido` (mensajes exactos).
  - `rechaza horario pasado, no en punto, fuera de horario y a más de 15 días` (mismo mensaje en los cuatro; `reserva.count()` sigue en 0).
  - `rechaza el tercer turno web del mismo teléfono` y `una cancelada o pasada libera el cupo`.
  - `una reserva interna no cuenta para el tope`.
  - `choque devuelve mensaje amable` → alquiler previo en 9 a las 19, web en 6A 19 → `"Ese horario ya no está disponible. Elegí otro."`.
  - `el turno de las 00:00 se acepta` (cierre 25, día 15 → 16/10 00:00).
- [ ] **Step 2:** `pnpm test tests/canchas-reserva-web.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `reserva-web.ts` y `actions-publicas.ts`. El tope se chequea fuera de la transacción de `crearAlquiler` (aceptable para la demo; anotarlo en un comentario).
- [ ] **Step 4:** Test → PASS; lint/tsc limpios.
- [ ] **Step 5: Commit** `feat(canchas): reserva web con tope por teléfono y campo trampa`

### Task 4: Página `/reservar`, bloque en la landing y rutas

**Files:**
- Create: `src/app/reservar/page.tsx`
- Create: `src/features/canchas/components/ReservaWeb.tsx` (`"use client"`)
- Modify: `src/features/landing/components/Secciones.tsx` (nueva `ReservaCancha`)
- Modify: `src/app/page.tsx` (insertar `<ReservaCancha />` después de `<IdealPara />`)
- Modify: `src/features/landing/components/WebPublica.tsx` (link "Reservar cancha" en el nav, primero)
- Modify: `src/features/auth/rutas-publicas.ts` (`"/reservar"` en `EXACTAS`)
- Modify: `src/features/landing/seo.ts` (`/reservar` en el sitemap, `changeFrequency: "daily"`, `priority: 0.9`)
- Test: `tests/rutas-publicas.test.ts`, `tests/landing-seo.test.ts`

**Interfaces:**
- Consumes: `diasReservables`, `horariosLibres`, `CanchaDisponible` (Task 2); `reservarCanchaWebAction`, `ReservaWebResumen` (Task 3); `WebPublica`, `BotonWhatsapp`/`linkWhatsapp`, `formatCentavos`.

Comportamiento:
- `page.tsx`: `searchParams.dia`; si no está o no está en `diasReservables(new Date(), cierre)`, usar el primero. Renderiza dentro de `WebPublica`: título "Reservá tu cancha", tira de días como `<Link href="/reservar?dia=…">` (etiqueta "Hoy", "Mañana", luego "sáb 14"), y `<ReservaWeb canchas={...} fecha={...} />`. Metadata: title `"Alquiler de cancha de fútbol en Mariano Acosta, Merlo"`, canonical `/reservar`. Es dinámica (no cachear).
- `ReservaWeb.tsx`: por cancha, nombre + precio (`formatCentavos(precio)` + "/hora", oculto si 0) + botones de horario; "No quedan horarios este día" si no hay. Al tocar un horario: panel con resumen, inputs Nombre y Teléfono (`type="tel"`, `autoComplete`), un input oculto `sitioWeb` (fuera de pantalla, `tabIndex={-1}`, `aria-hidden`), botón "Reservar". Éxito: "¡Listo! {cancha}, {dia} a las {hora}", texto "La seña se coordina por WhatsApp" y botón WhatsApp con mensaje `Hola! Reservé la cancha {cancha} el {dia} a las {hora} desde la web`. Error: mostrar el mensaje; si es el de horario no disponible, `router.refresh()`.
- `ReservaCancha` en la landing: bloque corto (título, una línea, botón "Ver horarios" → `/reservar`) con `id="reservar"`.

- [ ] **Step 1: Tests que fallan:** `esRutaPublica("/reservar") === true` y `esRutaPublica("/reservar/x") === false`; `generarSitemap()` incluye una entrada que termina en `/reservar`.
- [ ] **Step 2:** `pnpm test tests/rutas-publicas.test.ts tests/landing-seo.test.ts` → FAIL.
- [ ] **Step 3:** Implementar rutas, sitemap, página, componente y bloque.
- [ ] **Step 4:** Tests → PASS; `pnpm test` completo, lint, tsc, y `pnpm build` con `.env.test` limpios.
- [ ] **Step 5: Prueba en navegador** (dev en puerto 3200 contra `.env.test`, con canchas y config cargadas): reservar un turno desde `/reservar` en mobile (390px) y desktop; ver que el horario desaparece, que aparece en `/canchas` con "Sin seña" y "Web", y que un segundo intento en la 9 a la misma hora no se ofrece.
- [ ] **Step 6: Commit** `feat(web): página pública para reservar cancha`
