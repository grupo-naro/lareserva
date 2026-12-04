# Bot de WhatsApp para eventos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bot de WhatsApp (Evolution + n8n + Gemini) que manda el paquete de mensajes prearmados a quien consulta por eventos, responde dudas con lo cargado y, al detectar intención de reservar, deriva al encargado con un informe; mensajes y configuración editables desde el panel de La Revancha.

**Architecture:** Dos piezas. (1) En la app Next.js: modelos `MensajeBot`/`ConfigBot`, sección de admin "Bot", y dos endpoints con clave (`/api/bot/conocimiento` y `/api/bot/decidir`). **La lógica de decisión del bot (etapas, cuándo mandar el paquete, cuándo derivar, el informe) vive en un módulo TypeScript puro y testeado** (`src/features/bot/decidir.ts`), expuesto por `/api/bot/decidir`. (2) En n8n: workflow "La Revancha — Bot eventos" con la mecánica de "Canchitas — Bot v2" (webhook Evolution, buffer 30 s, lock, contexto en Redis, Gemini para clasificar/extraer y para redactar respuestas), que en lugar de un nodo "Cerebro" gigante llama a `/api/bot/decidir` y ejecuta lo que devuelve. Esto mantiene la metodología de Canchitas (el código decide, Gemini clasifica y redacta) con la decisión testeable.

**Tech Stack:** Next.js 16.3.5, Prisma 6 + Postgres (Neon), Vitest; n8n (vía MCP n8n-mcp), Evolution API, Redis, Gemini (mismo modelo y cadena de fallback que Canchitas).

**Spec:** `docs/superpowers/specs/2026-12-04-bot-whatsapp-eventos-design.md`

## Global Constraints

- Leer la guía relevante en `node_modules/next/dist/docs/` antes de escribir código de Next.
- Número del complejo: `5491134197782`. Números se manejan como dígitos con prefijo `549` (formato Evolution).
- Etapas: `nuevo` → `presentado` → `derivado`. Silencio tras derivar: `ConfigBot.horasSilencio` (default **12**).
- Paquete de presentación: mensajes `tipo: presentacion` activos, **textuales**, en `orden`, cada uno como mensaje separado; **una sola vez por número**; solo ante intención de eventos (`info_evento`, `duda`, `quiere_reservar`, `precio`).
- `precio` se trata como `quiere_reservar` (deriva). `humano` deriva. `alquiler_cancha` deriva con el mensaje `alquiler_cancha`, **sin** paquete.
- El bot no inventa precios, disponibilidad, fechas, edades ni reglas: las respuestas a dudas se redactan solo con el conocimiento de `/api/bot/conocimiento`.
- Informe al encargado: motivo, actividades/pack, personas, edades, fecha tentativa, nombre, número, notas; lo faltante como **"sin dato"**; incluye link `https://wa.me/<numero>`.
- Modo prueba: con `modoPrueba` activo, el bot solo atiende `numerosPrueba`. Nunca atiende `numerosExcluidos`. Con `activo: false`, no atiende a nadie.
- Si el encargado escribe a mano (mensaje `fromMe` que no envió el bot), ese chat pasa a `derivado`.
- Endpoints `/api/bot/*`: auth por header `x-api-key` == `process.env.BOT_API_KEY` (comparación en tiempo constante); sin la variable configurada, responden 503. Sin precios en el conocimiento.
- n8n: claves (Gemini, Evolution, `BOT_API_KEY`) como **credenciales/variables de n8n**, nunca escritas en nodos. Claves de Redis con prefijo `larevancha:`. Instancia de Evolution nueva: `larevancha`.
- Migraciones: generar con `prisma migrate diff` (la base de test tiene un checksum viejo) y aplicar con `pnpm dotenv -e .env.test -- prisma migrate deploy`. Nunca contra `.env`.
- Textos en español rioplatense.

## Review Focus

1. **Mensaje de un número excluido o, en modo prueba, de un número fuera de la lista** → el bot no responde nada. Test en Task 2.
2. **Cliente ya derivado que escribe de nuevo dentro de las horas de silencio** → silencio; pasadas las horas, responde sin repetir el paquete. Test en Task 2.
3. **Primer mensaje que ya pide fecha** ("quiero reservar un cumple el 14") → paquete + derivación + informe, en ese orden. Test en Task 2.
4. **Número del encargado cargado como "11 3662-0274" o "+54 9 11 3662 0274"** → se normaliza a `5491136620274`; inválido → error claro. Test en Task 1.
5. **Request a `/api/bot/*` sin clave, con clave errónea o con `BOT_API_KEY` sin configurar** → 401 / 401 / 503, sin filtrar datos. Test en Task 3.

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `prisma/schema.prisma` + migración `*_bot` | `MensajeBot`, `ConfigBot` + borradores sembrados |
| `src/features/bot/numeros.ts` | `normalizarNumeroAR` |
| `src/features/bot/service.ts` | CRUD de mensajes y config |
| `src/features/bot/decidir.ts` | Máquina de estados del bot (pura) |
| `src/features/bot/informe.ts` | Texto del informe al encargado (puro) |
| `src/features/bot/conocimiento.ts` | Arma el JSON de conocimiento |
| `src/features/bot/clave.ts` | Validación de `x-api-key` |
| `src/app/api/bot/conocimiento/route.ts`, `src/app/api/bot/decidir/route.ts` | Endpoints |
| `src/features/bot/actions.ts`, `src/features/bot/components/*`, `src/app/admin/bot/page.tsx` | Panel |
| `src/features/auth/rutas-publicas.ts`, `src/features/shell/nav-groups.ts` | Ruta pública `/api/bot/`, grupo "Bot" |
| n8n: "La Revancha — Bot eventos", "La Revancha — Bot errores", "La Revancha — Bot activación" | Orquestación |
| `docs/despliegue-bot.md` | Pasos de puesta en marcha |

---

### Task 1: Modelos, migración y servicio del bot

**Files:**
- Modify: `prisma/schema.prisma`, `tests/setup.ts`
- Create: `prisma/migrations/<ts>_bot/migration.sql`, `src/features/bot/numeros.ts`, `src/features/bot/service.ts`
- Test: `tests/bot-service.test.ts`

**Interfaces:**
- Produces (Prisma): `enum TipoMensajeBot { presentacion derivacion alquiler_cancha }`; `model MensajeBot { id String @id @default(cuid()); tipo TipoMensajeBot; titulo String; texto String; orden Int @default(0); activo Boolean @default(true); updatedAt DateTime @updatedAt }`; `model ConfigBot { id String @id @default("unica"); activo Boolean @default(false); modoPrueba Boolean @default(true); whatsappEncargado String?; horasSilencio Int @default(12); numerosPrueba String[]; numerosExcluidos String[]; updatedAt DateTime @updatedAt }`.
- Produces: `normalizarNumeroAR(entrada: string): string | null` — deja dígitos; `549` + 10 dígitos → igual; `54` + 10 → inserta `9`; 10 dígitos → `549` + ...; `15` intermedio no se soporta (→ null); otra longitud → null.
- Produces: `interface ConfigBotData { activo: boolean; modoPrueba: boolean; whatsappEncargado: string | null; horasSilencio: number; numerosPrueba: string[]; numerosExcluidos: string[] }`; `getConfigBot(): Promise<ConfigBotData>` (defaults si no hay fila: activo false, modoPrueba true, horas 12, listas vacías); `guardarConfigBot(input: ConfigBotData): Promise<ConfigBotData>` — normaliza todos los números con `normalizarNumeroAR` (inválido → `"Número inválido: <entrada>"`), dedup listas, `horasSilencio` entero 1–168 (`"Las horas de silencio van de 1 a 168"`).
- Produces: `listMensajesBot(): Promise<MensajeBot[]>` (por tipo, orden); `crearMensajeBot(input: { tipo; titulo; texto; activo?: boolean }): Promise<MensajeBot>` (orden = último+1 del tipo; texto no vacío `"El mensaje no puede estar vacío"`); `actualizarMensajeBot(id, input: Partial<{ titulo; texto; activo }>)`; `borrarMensajeBot(id)` (solo tipo `presentacion`; los otros dos son únicos y no se borran: `"Este mensaje no se puede borrar"`); `reordenarPresentacion(ids: string[])`.
- La migración siembra: 1 `derivacion` ("Te vamos a derivar al área de reservas. En unos minutos te responden por acá para concretar la reserva. ¡Gracias!"), 1 `alquiler_cancha` ("¡Hola! Te paso con el encargado para el alquiler de cancha, en un ratito te responde por acá."), y 4 `presentacion` borrador con títulos Hidrogel / Salón gaming / Fútbol / Pileta y texto que empiece con `[BORRADOR]` + una línea genérica (sin edades ni reglas inventadas). `ConfigBot` 'unica' con defaults.

- [ ] **Step 1: Tests que fallan** (Review Focus 4):

```ts
it("normalizarNumeroAR acepta 11 3662-0274, +54 9 11 3662 0274 y 5491136620274 → 5491136620274")
it("normalizarNumeroAR rechaza 123 y 15-3662-0274")
it("getConfigBot sin fila devuelve activo false, modoPrueba true, 12 horas")
it("guardarConfigBot normaliza y deduplica números y rechaza horas fuera de 1-168")
it("crearMensajeBot agrega al final del tipo y reordenarPresentacion respeta el orden dado")
it("borrarMensajeBot no deja borrar derivacion ni alquiler_cancha")
```
- [ ] **Step 2:** FAIL. **Step 3:** Schema + migración (diff + seed SQL) + deploy a test DB + `resetDb` (borrar `mensajeBot`, `configBot`) + implementar. **Step 4:** PASS + `pnpm test`.
- [ ] **Step 5: Commit** `feat(bot): modelos y servicio de mensajes y configuración`.

---

### Task 2: Decisión e informe (lógica pura)

**Files:**
- Create: `src/features/bot/decidir.ts`, `src/features/bot/informe.ts`
- Test: `tests/bot-decidir.test.ts`

**Interfaces:**
- Consumes: `ConfigBotData` (Task 1).
- Produces:
```ts
export type Etapa = "nuevo" | "presentado" | "derivado"
export type Intencion = "info_evento" | "duda" | "quiere_reservar" | "precio" | "humano" | "alquiler_cancha" | "saludo" | "otro"
export interface DatosEvento { motivo?: string | null; actividades?: string[] | null; pack?: string | null; personas?: number | null; edades?: string | null; fechaTentativa?: string | null; nombre?: string | null; notas?: string | null }
export interface ContextoBot { etapa: Etapa; paqueteEnviado: boolean; derivadoEn: number | null; datos: DatosEvento }
export interface EntradaDecidir {
  numero: string; nombrePerfil: string; texto: string
  origen: "cliente" | "encargado"          // encargado = fromMe que no envió el bot
  tipo: "texto" | "multimedia"
  ctx: ContextoBot | null
  clasificacion: { intencion: Intencion; datos: DatosEvento } | null   // null si origen encargado o multimedia
  config: ConfigBotData
  mensajes: { presentacion: string[]; derivacion: string; alquilerCancha: string }
  ahora: number                              // ms
}
export type MensajeSalida = { tipo: "texto"; texto: string } | { tipo: "redactar" }   // redactar = n8n le pide a Gemini la respuesta
export interface SalidaDecidir { atender: boolean; ctx: ContextoBot; aCliente: MensajeSalida[]; alEncargado: string | null }
export function decidir(e: EntradaDecidir): SalidaDecidir
export function armarInforme(p: { numero: string; nombrePerfil: string; datos: DatosEvento; motivoDerivacion: string }): string
```
- Reglas de `decidir` (en orden):
  1. `!config.activo`, número en `numerosExcluidos`, o `modoPrueba` y número fuera de `numerosPrueba` → `atender: false`, ctx sin cambios (o inicial), nada que mandar.
  2. `origen: "encargado"` → ctx `derivado` con `derivadoEn: ahora`, nada que mandar.
  3. ctx `derivado` y `ahora - derivadoEn < horasSilencio·3600000` → `atender: false`. Si ya venció, se trata como `presentado`.
  4. `tipo: "multimedia"` → un texto fijo: `"Perdón, no puedo ver fotos ni archivos. ¿Me lo escribís por texto?"`.
  5. Mezcla `clasificacion.datos` sobre `ctx.datos` (valores no nulos pisan; `actividades` une sin repetir).
  6. Intención:
     - `humano` → [derivacion] + informe (`motivoDerivacion: "Pidió hablar con una persona"`) → `derivado`.
     - `alquiler_cancha` → [alquilerCancha] + informe (`"Consulta por alquiler de cancha"`, notas = texto) → `derivado`. Sin paquete.
     - `quiere_reservar` | `precio` → (paquete si `!paqueteEnviado`) + [derivacion] + informe (`"Quiere reservar"` / `"Pregunta precio"`) → `derivado`, `paqueteEnviado: true`.
     - `info_evento` → paquete si `!paqueteEnviado`, si no `[redactar]` → `presentado`.
     - `duda` → (paquete si `!paqueteEnviado`) + `[redactar]` → `presentado`.
     - `saludo` | `otro` → `[redactar]`; etapa `nuevo` se mantiene si no hubo paquete.
  7. Paquete = cada texto de `mensajes.presentacion` como `{tipo:"texto"}` en orden. Si `presentacion` está vacío, el paquete no agrega nada (y no marca `paqueteEnviado`).
- `armarInforme` formato (líneas, "sin dato" para lo faltante):
```
🔔 <motivoDerivacion> — <nombre ?? nombrePerfil ?? "sin nombre"> (+<numero>)
Qué: <motivo ?? "sin dato"> · <pack o actividades unidas por ", " ?? "sin dato">
Personas: <personas ?? "sin dato"> · Edades: <edades ?? "sin dato">
Fecha tentativa: <fechaTentativa ?? "sin dato">
Notas: <notas ?? "—">
Chat: https://wa.me/<numero>
```

- [ ] **Step 1: Tests que fallan:**
```ts
it("bot inactivo, número excluido o fuera de modo prueba → no atiende")                 // Review Focus 1
it("info_evento en nuevo → manda el paquete en orden y pasa a presentado")
it("duda en nuevo → paquete y después redactar")
it("info_evento con paquete ya enviado → solo redactar, no repite el paquete")
it("quiere_reservar en el primer mensaje → paquete, derivación e informe, en ese orden")  // Review Focus 3
it("precio → deriva como quiere_reservar")
it("alquiler_cancha → mensaje de cancha + informe, sin paquete")
it("humano → derivación + informe")
it("derivado dentro de horasSilencio → no atiende; vencido → redactar sin paquete")       // Review Focus 2
it("origen encargado → pasa a derivado sin mandar nada")
it("multimedia → pide texto")
it("mezcla datos: no nulos pisan, actividades se unen sin repetir")
it("armarInforme marca 'sin dato' y arma el link wa.me")
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS + suite.
- [ ] **Step 5: Commit** `feat(bot): decisión de etapas e informe al encargado`.

---

### Task 3: API para n8n

**Files:**
- Create: `src/features/bot/clave.ts`, `src/features/bot/conocimiento.ts`, `src/app/api/bot/conocimiento/route.ts`, `src/app/api/bot/decidir/route.ts`
- Modify: `src/features/auth/rutas-publicas.ts` (+ `"/api/bot/"` como prefijo público), `tests/rutas-publicas.test.ts`
- Test: `tests/bot-api.test.ts`

**Interfaces:**
- Consumes: Task 1 (`getConfigBot`, `listMensajesBot`), Task 2 (`decidir`, tipos), `listActividadesActivas`, `listPacksActivos`, `armarDetallePack`, `NEGOCIO`, `siteUrl` (landing).
- Produces: `verificarClaveBot(req: Request): "ok" | "sin-clave-configurada" | "invalida"` (timingSafeEqual sobre `x-api-key` vs `process.env.BOT_API_KEY`).
- Produces: `armarConocimiento(): Promise<Conocimiento>` donde `Conocimiento = { config: ConfigBotData; mensajes: EntradaDecidir["mensajes"]; actividades: { nombre; descripcion; edadMinima: number | null; reglas: string[] }[]; packs: { nombre; descripcion; incluye: { nombre; duracion: string | null }[]; detalles: string[]; url: string }[]; negocio: { nombre; ubicacion; maps; instagram; web } }`. Solo activos; sin precios.
- `GET /api/bot/conocimiento` → 200 `Conocimiento`; `POST /api/bot/decidir` body = `EntradaDecidir` sin `config`/`mensajes`/`ahora` (los completa el server con `armarConocimiento()` y `Date.now()`) → 200 `SalidaDecidir`; body inválido → 400. Clave: inválida/ausente → 401, sin `BOT_API_KEY` → 503.
- `esRutaPublica("/api/bot/decidir") === true`, `esRutaPublica("/api/auth/x")` sigue igual que hoy.

- [ ] **Step 1: Tests que fallan** (Review Focus 5): `verificarClaveBot` (sin env → sin-clave-configurada; distinta → invalida; igual → ok); `armarConocimiento` devuelve mensajes de presentación activos en orden, actividades activas con reglas, packs activos sin campo de precio; handlers exportados (`GET`, `POST` importados del route file) responden 401/503/200 y 400 con body inválido; rutas públicas.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar (leer en la doc de Next cómo se escriben route handlers en `app/api`). **Step 4:** PASS + suite + `tsc` + build con `.env.test`.
- [ ] **Step 5: Commit** `feat(bot): API de conocimiento y decisión para n8n`.

---

### Task 4: Panel "Bot"

**Files:**
- Create: `src/features/bot/actions.ts`, `src/features/bot/components/MensajesBot.tsx`, `src/features/bot/components/ConfigBotForm.tsx`, `src/app/admin/bot/page.tsx`
- Modify: `src/features/shell/nav-groups.ts` (grupo `{ label: "Bot", items: [{ href: "/admin/bot", label: "WhatsApp", descripcion: "Mensajes prearmados y configuración del bot de eventos.", adminOnly: true }] }` después de "Web")

**Interfaces:**
- Consumes: Task 1 servicio.
- Produces: actions admin-only (patrón `requireAdmin` de `src/features/landing/actions.ts`) para crear/editar/borrar/reordenar mensajes y guardar config.
- Página `AppShell requireRole="admin"`: tres bloques — **Mensajes de presentación** (lista con ↑/↓, activo, editar texto en textarea grande, agregar, borrar; aviso visible si algún texto empieza con `[BORRADOR]`), **Mensajes fijos** (derivación y alquiler de cancha), **Configuración** (bot activo, modo prueba, WhatsApp del encargado, horas de silencio, números de prueba y excluidos como listas editables). Texto de ayuda: "El bot manda estos mensajes tal cual, en este orden."

- [ ] **Step 1:** Implementar. **Step 2:** lint, tsc, test, build → OK. **Step 3: Commit** `feat(bot): sección Bot en el panel`.

---

### Task 5: Workflows de n8n

**Files:** ninguno en el repo (se construye con las herramientas MCP de n8n; usar las skills `n8n-mcp-tools-expert`, `n8n-workflow-patterns`, `n8n-code-javascript`, `n8n-expression-syntax`). Referencia: leer "Canchitas — Bot v2" (`I8yiX4g1rGh5Hb2U`) completo antes de empezar.

**Interfaces:**
- Consumes: `GET/POST https://larevancha.gruponaro.com.ar/api/bot/...` (Task 3) con header `x-api-key`.
- Credenciales/variables en n8n (no en nodos): Gemini API key, Evolution apikey, `BOT_API_KEY`, base URL de la API. **Pedir los valores al usuario**; no copiar las claves escritas en los nodos de Canchitas.
- Redis (mismo que Canchitas), claves: `larevancha:ctx:<numero>` (ContextoBot JSON, TTL 30 días), `larevancha:buf:<numero>` (buffer), `larevancha:lock:<numero>` (SET NX, TTL 240 s), `larevancha:enviados` (set de IDs enviados por el bot, TTL 7 días), `larevancha:conocimiento` (cache 5 min).

Workflow **"La Revancha — Bot eventos"** (inactivo hasta Task 6):
1. Webhook (Evolution, instancia `larevancha`) → **Extraer** (como Canchitas: descartar grupos, mensajes > 180 s; transcribir audio con Gemini; si `fromMe`: si el ID está en `larevancha:enviados` descartar, si no → `origen: "encargado"`).
2. Buffer 30 s + lock por número (como Canchitas, lock en Redis).
3. Leer contexto + conocimiento (cache) → si `origen: "cliente"` y es texto: **Clasificar** con Gemini (`responseSchema` con `intencion` enum de Task 2 y los campos de `DatosEvento`; `temperature: 0`; prompt con hoy/día de semana TZ Buenos Aires y la lista de actividades/packs para reconocerlos).
4. `POST /api/bot/decidir` → si `atender: false`, guardar ctx y terminar.
5. Por cada `aCliente`: `texto` → enviar tal cual; `redactar` → Gemini con el conocimiento completo + datos ya juntados + mensaje del cliente, prompt: responder breve en rioplatense **solo** con ese material; si no está, decir que lo confirma el área de reservas y no inventar precios ni disponibilidad. Enviar en orden con ~1,5 s de pausa; guardar cada ID devuelto por Evolution en `larevancha:enviados`.
6. `alEncargado` → `sendText` a `config.whatsappEncargado` (guardar su ID también).
7. Guardar ctx, liberar lock.

Workflow **"La Revancha — Bot errores"**: copia de "Canchitas — Bot errores (email)" apuntando a este bot.

Workflow **"La Revancha — Bot activación"** (manual): lista los chats de la instancia en Evolution y, para los que tuvieron mensajes `fromMe` en los últimos 7 días, escribe `larevancha:ctx:<numero>` con `{ etapa: "derivado", paqueteEnviado: true, derivadoEn: ahora, datos: {} }`.

- [ ] **Step 1:** Construir los tres workflows; `n8n_validate_workflow` sin errores.
- [ ] **Step 2:** Probar con `n8n_test_workflow` enviando payloads de Evolution de ejemplo (texto de interés, duda, "¿tenés el 14?", audio, fromMe del bot, fromMe manual) con el bot en modo prueba y verificar en las ejecuciones que cada caso sigue la rama esperada.
- [ ] **Step 3:** Exportar los JSON de los workflows a `docs/n8n/` (sin credenciales) y commitear `chore(bot): workflows de n8n`.

---

### Task 6: Puesta en marcha

**Files:**
- Create: `docs/despliegue-bot.md`

Contenido (pasos para el usuario, en orden): aplicar la migración `*_bot` a producción; configurar `BOT_API_KEY` en Vercel y desplegar; crear la instancia `larevancha` en Evolution y vincular el número escaneando el QR desde WhatsApp Business (Dispositivos vinculados); configurar el webhook de la instancia hacia el workflow; cargar en **Bot → WhatsApp** los textos reales, el WhatsApp del encargado, los números de prueba, y dejar **modo prueba** encendido; activar el bot y probar desde los números de prueba; correr "Bot activación"; recién entonces apagar el modo prueba.

- [ ] **Step 1:** Escribir el documento. **Step 2: Commit** `docs: puesta en marcha del bot`.
