# Landing pública y packs de eventos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Landing pública en `/` orientada a eventos, página pública por pack en `/packs/[slug]`, admin de actividades y packs, SEO local; el panel interno pasa a `/admin`.

**Architecture:** Nueva feature `src/features/landing/` (patrón del repo: `service.ts` testeable, `actions.ts` con `"use server"`, `components/`). Modelos Prisma `Actividad`, `Pack`, `PackItem` independientes de `Espacio`. Fotos fijas en `public/fotos/` con un catálogo tipado en código. Rutas públicas estáticas, revalidadas bajo demanda al guardar en el admin; el resto del sitio sigue protegido por el proxy de Auth.js.

**Tech Stack:** Next.js 16.3.5 (App Router; `metadata`, `generateMetadata`, `generateStaticParams`, `sitemap.ts`, `robots.ts`, `next/image`), React 19, Prisma 6 + Postgres, Tailwind v4, Vitest con Postgres real.

**Spec:** `docs/superpowers/specs/2026-11-12-landing-publica-design.md`

## Global Constraints

- Leer la guía relevante en `node_modules/next/dist/docs/` antes de escribir código de Next (AGENTS.md: "This is NOT the Next.js you know").
- **El precio no aparece en ninguna página pública.**
- Datos del negocio (constantes en `src/features/landing/negocio.ts`): nombre "La Revancha Club House"; localidad "Mariano Acosta, Merlo, Buenos Aires"; coords `-34.7056585, -58.7903214`; WhatsApp `5491134197782` (mostrar "11 3419-7782"); Instagram `https://www.instagram.com/larevancha.clubhouse`; Facebook `https://www.facebook.com/LaRevanchaClubHouse/`; Maps `https://maps.app.goo.gl/3SiEdVHAnhE5qyGG6`; zonas "Merlo, Marcos Paz, Moreno y General Rodríguez".
- URL pública: `process.env.NEXT_PUBLIC_SITE_URL ?? "https://larevancha.gruponaro.com.ar"`.
- Mensaje WhatsApp de pack: exactamente `Hola! Quiero consultar por el {nombre del pack}`; mensaje general: `Hola! Quiero consultar por un evento en La Revancha`.
- Estilo visual "Acción": fondo oscuro, títulos grandes en mayúsculas, acentos con colores del logo (verde, rojo, azul, naranja), botón WhatsApp verde siempre visible (fijo en mobile). Boceto: `.superpowers/brainstorm/2038-1794514015/content/direccion-visual.html` opción A. Mobile-first.
- Rutas públicas: `/`, `/packs/*`, `/sitemap.xml`, `/robots.txt`, imágenes OG/íconos y archivos de `public/`. Todo lo demás requiere login. Las rutas públicas no leen sesión ni cookies.
- Páginas internas: header `X-Robots-Tag: noindex` y deshabilitadas en `robots.txt` (`/admin`, `/pos`, `/comandas`, `/agenda`, `/canchas`, `/login`, `/cambiar-password`, `/api`). Fuera de producción (`VERCEL_ENV !== "production"`) todo `noindex` / `Disallow: /`.
- No se publican edades ni reglas inventadas: actividades sembradas con `edadMinima` null y `reglas` vacías; lo vacío no se muestra.
- Fotos con texto/logo encima (quincho, pileta, vóley) nunca como portada.
- Textos en español rioplatense.
- Tests: `pnpm test <archivo>` (DB de test local Docker vía `.env.test`). Nunca usar la DB de `.env`.
- Migraciones: crear/aplicar solo contra la DB de test (`pnpm dotenv -e .env.test -- prisma migrate dev --create-only --name <n>` y `... prisma migrate deploy`).

## Review Focus

1. **Un usuario sin login visita `/admin`, `/pos`, `/agenda` o `/canchas`** → redirige a `/login`; visita `/` o `/packs/x` → ve la página sin redirección. Test en Task 3.
2. **Pack inactivo o slug inexistente** → 404 y fuera del sitemap. Test en Task 2 (service) y verificación en Task 7.
3. **Nombre de pack con tildes, ñ o símbolos** ("Pack Despedida de Año!") → slug `pack-despedida-de-ano`; slug duplicado → error claro. Test en Task 2.
4. **Actividad sin edad ni reglas** → la página del pack no muestra encabezados vacíos. Test en Task 2 (`armarDetallePack`).
5. **Mensaje de WhatsApp con caracteres especiales** → link `wa.me` correctamente codificado. Test en Task 4.

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `prisma/schema.prisma` + migración `*_landing` | `Actividad`, `Pack`, `PackItem`; seed de las 7 actividades |
| `src/features/landing/negocio.ts` | Constantes del negocio + `siteUrl()` |
| `src/features/landing/whatsapp.ts` | `linkWhatsapp(mensaje)` |
| `src/features/landing/fotos.ts` | Catálogo de fotos fijas |
| `src/features/landing/slug.ts` | `slugify` |
| `src/features/landing/service.ts` | Lecturas públicas y CRUD admin de actividades/packs |
| `src/features/landing/actions.ts` | Server actions admin (revalidan rutas públicas) |
| `src/features/landing/components/*` | Secciones públicas y formularios admin |
| `src/app/page.tsx` | Landing pública |
| `src/app/packs/[slug]/page.tsx` | Detalle de pack |
| `src/app/admin/page.tsx` | Panel interno (movido desde `/`) |
| `src/app/admin/actividades/page.tsx`, `src/app/admin/packs/**` | Admin web |
| `src/app/sitemap.ts`, `src/app/robots.ts` | SEO |
| `src/features/auth/auth.ts`, `src/features/auth/rutas-publicas.ts` | Rutas públicas en `authorized` |
| `next.config.ts` | Header `X-Robots-Tag` en rutas internas |
| `public/fotos/*` | Fotos renombradas |

---

### Task 1: Modelos, migración y servicio de actividades

**Files:**
- Modify: `prisma/schema.prisma`, `tests/setup.ts`
- Create: `prisma/migrations/<ts>_landing/migration.sql`, `src/features/landing/service.ts`
- Test: `tests/landing-actividades.test.ts`

**Interfaces:**
- Produces (Prisma):
  - `model Actividad { id String @id @default(cuid()); slug String @unique; nombre String; descripcionCorta String; descripcion String; edadMinima Int?; reglas String[]; orden Int @default(0); activa Boolean @default(true); updatedAt DateTime @updatedAt; packItems PackItem[] }`
  - `model Pack { id String @id @default(cuid()); slug String @unique; nombre String; descripcion String; detalles String[]; fotoPortada String; activo Boolean @default(true); orden Int @default(0); createdAt DateTime @default(now()); updatedAt DateTime @updatedAt; items PackItem[] }`
  - `model PackItem { id String @id @default(cuid()); packId String; pack Pack @relation(..., onDelete: Cascade); actividadId String; actividad Actividad @relation(...); horas Float?; etiqueta String?; orden Int @default(0); @@index([packId]) }`
- Produces (service):
  - `type ActividadSlug = "hidrogel" | "zona-gamer" | "futbol" | "voley-playa" | "minigolf" | "quincho" | "pileta"`
  - `listActividadesActivas(): Promise<Actividad[]>` (por `orden`)
  - `listTodasLasActividades(): Promise<Actividad[]>`
  - `actualizarActividad(id: string, input: { nombre?: string; descripcionCorta?: string; descripcion?: string; edadMinima?: number | null; reglas?: string[]; orden?: number; activa?: boolean }): Promise<Actividad>` — trimea strings, descarta reglas vacías, valida `edadMinima` entero 0–99 (`"La edad mínima tiene que ser un número entre 0 y 99"`), nombre no vacío.
  - `sembrarActividades(): Promise<void>` — idempotente (upsert por slug, sin pisar textos existentes); la misma data que la migración.

- [ ] **Step 1:** Editar schema; generar migración con `--create-only` contra `.env.test`; agregar al SQL los `INSERT ... ON CONFLICT ("slug") DO NOTHING` de las 7 actividades con `orden` 1–7 en este orden, `edadMinima` NULL, `reglas` `'{}'` y textos genéricos (nombre visible / descripcionCorta / descripcion):
  - hidrogel — "Hidrogel" / "Batallas por equipos con pistolas de bolitas de gel." / "Un campo con trincheras y obstáculos para jugar por equipos con marcadoras de hidrogel: adrenalina sin dolor y sin manchas."
  - zona-gamer — "Zona Gamer" / "Juegos de pantalla con pistolas de luz y consolas." / "Un salón con pantallas, consolas y pistolas de luz para jugar en grupo."
  - futbol — "Fútbol" / "Cancha de césped sintético de 9, o tres de 6." / "Cancha de césped sintético que se usa entera como fútbol 9 o dividida en tres canchas de fútbol 6."
  - voley-playa — "Vóley playa" / "Cancha de arena para armar partidos." / "Cancha de vóley con arena para jugar descalzos."
  - minigolf — "Minigolf" / "Recorrido de minigolf para todas las edades." / "Un recorrido de minigolf al aire libre para jugar en familia o con amigos."
  - quincho — "Quincho" / "Quincho al aire libre para comer y festejar." / "Quincho con techo de paja, mesas y parrilla para la comida y la torta."
  - pileta — "Pileta" / "Pileta para los días de calor (temporada de verano)." / "Pileta al aire libre disponible en la temporada de verano."
- [ ] **Step 2:** Aplicar (`... prisma migrate deploy` con `.env.test`), `pnpm prisma generate`; agregar a `resetDb` `packItem`, `pack`, `actividad` (en ese orden, antes de las tablas existentes que no dependen).
- [ ] **Step 3: Tests que fallan** (`sembrarActividades()` en beforeEach):

```ts
it("siembra las 7 actividades en orden y sin edad ni reglas")
it("sembrarActividades no pisa textos editados")
it("actualizarActividad trimea, descarta reglas vacías y valida edad 0-99")
it("listActividadesActivas excluye las desactivadas")
```
- [ ] **Step 4:** Correr → FAIL. **Step 5:** Implementar. **Step 6:** Correr test + suite → PASS.
- [ ] **Step 7: Commit** `feat(landing): actividades y packs en el esquema`.

---

### Task 2: Servicio de packs y slug

**Files:**
- Create: `src/features/landing/slug.ts`
- Modify: `src/features/landing/service.ts`
- Test: `tests/landing-packs.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `slugify(texto: string): string` — minúsculas, sin tildes (NFD + remover diacríticos), ñ→n, no alfanumérico → `-`, colapsa y recorta guiones.
  - `interface PackInput { nombre: string; slug?: string; descripcion: string; detalles: string[]; fotoPortada: string; activo: boolean; orden: number; items: { actividadId: string; horas: number | null; etiqueta: string | null }[] }`
  - `crearPack(input: PackInput): Promise<Pack>` / `actualizarPack(id: string, input: PackInput): Promise<Pack>` — slug = `slugify(input.slug || input.nombre)`; valida nombre, ≥1 item, `horas` múltiplo de 0.5 y > 0 si no es null (`"Las horas van de a media hora"`), `fotoPortada` existente en el catálogo **y no marcada `soloTarjeta`** (Task 4 — hasta entonces validar contra `esFotoPortadaValida` importado de `fotos.ts`; si Task 4 no existe aún, crear en esta task un `fotos.ts` mínimo con la firma de Task 4 y el catálogo vacío, y que Task 4 lo complete), slug único (`"Ya hay un pack con ese link"`). `actualizarPack` reemplaza los items en una transacción.
  - `listPacksActivos(): Promise<PackConItems[]>` (por `orden`) y `listTodosLosPacks()`; `type PackConItems = Pack & { items: (PackItem & { actividad: Actividad })[] }` con items por `orden`.
  - `getPackActivoPorSlug(slug: string): Promise<PackConItems | null>` — null si no existe o inactivo.
  - `armarDetallePack(pack: PackConItems): { incluye: { nombre: string; duracion: string | null }[]; reglas: { actividad: string; edadMinima: number | null; reglas: string[] }[] }` — pura. `duracion`: `"2 h"`, `"1,5 h"`, la `etiqueta` si hay, combinadas `"2 h · toda la tarde"`, o null. `reglas`: una entrada por actividad distinta del pack **solo si** tiene `edadMinima` o reglas.

- [ ] **Step 1: Tests que fallan:**

```ts
it("slugify('Pack Despedida de Año!') === 'pack-despedida-de-ano'")
it("crearPack genera slug, guarda items en orden y rechaza slug repetido")
it("rechaza horas que no son de a media hora y packs sin items")
it("actualizarPack reemplaza los items")
it("getPackActivoPorSlug devuelve null para inactivo o inexistente")   // Review Focus 2
it("armarDetallePack formatea '1,5 h' y '2 h · toda la tarde' y omite actividades sin edad ni reglas") // Review Focus 4
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS (test + suite).
- [ ] **Step 5: Commit** `feat(landing): servicio de packs`.

---

### Task 3: Panel a `/admin` y rutas públicas

**Files:**
- Create: `src/app/admin/page.tsx` (contenido actual de `src/app/page.tsx`), `src/features/auth/rutas-publicas.ts`
- Modify: `src/app/page.tsx` (placeholder público mínimo hasta Task 6: título y botón WhatsApp, sin AppShell), `src/features/auth/auth.ts` (`authorized`), `src/proxy.ts` si hace falta, `src/features/shell/AppShell.tsx` (redirect por rol → `/admin`), `src/features/shell/TopBar.tsx` (logo → `/admin`), `src/app/cambiar-password/actions.ts` (→ `/admin`), `src/app/layout.tsx` (metadata pública base: `metadataBase` = `siteUrl()`, title template `"%s | La Revancha Club House"`, default "La Revancha Club House — Cumpleaños y eventos en Mariano Acosta, Merlo", description pública, `lang="es-AR"`), `next.config.ts` (header `X-Robots-Tag: noindex` para las rutas internas de Global Constraints; conservar `withSerwist` y `useOffline`)
- Create: `src/features/landing/negocio.ts`
- Test: `tests/rutas-publicas.test.ts`

**Interfaces:**
- Produces: `esRutaPublica(pathname: string): boolean` — true para `/`, `/packs` y `/packs/...`, `/sitemap.xml`, `/robots.txt`, `/opengraph-image*`, `/twitter-image*`, `/icon*`, `/apple-icon*`, `/fotos/...`, `/manifest.json`; false para todo lo demás (incluye `/admin`, `/administrador`, `/packsx`). `authorized({ auth, request })` → `esRutaPublica(request.nextUrl.pathname) || !!auth?.user` (verificar firma en node_modules/next-auth).
- Produces: `negocio.ts` con las constantes de Global Constraints y `siteUrl(): string`.
- Las páginas internas que hoy heredan metadata "Gestión de cantina y stock" quedan con title por template; no importa su SEO (noindex).

- [ ] **Step 1: Test que falla** con la tabla de casos de arriba (Review Focus 1).
- [ ] **Step 2:** FAIL. **Step 3:** Implementar.
- [ ] **Step 4:** `pnpm test`, `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm dotenv -e .env.test -- next build` → OK; en la salida del build `/` debe figurar como estática (○) o con revalidación, no dinámica (ƒ). Si es dinámica, encontrar qué lee sesión/cookies y corregir.
- [ ] **Step 5: Commit** `feat(landing): panel interno a /admin y rutas públicas`.

---

### Task 4: Fotos y helpers (catálogo, WhatsApp)

**Files:**
- Create/complete: `src/features/landing/fotos.ts`, `src/features/landing/whatsapp.ts`
- Move: las 14 fotos de `public/*.jpg` → `public/fotos/` (sin EXIF; re-encodear con `sharp` si está disponible vía Next, si no con la herramienta que haya; reportar cuál)
- Test: `tests/landing-fotos.test.ts`

**Interfaces:**
- Produces: `interface Foto { clave: string; src: string; alt: string; actividad: ActividadSlug; ancho: number; alto: number; soloTarjeta: boolean }`; `FOTOS: Foto[]`; `fotosDe(actividad: ActividadSlug): Foto[]`; `getFoto(clave: string): Foto | undefined`; `esFotoPortadaValida(clave: string): boolean`; `FOTO_HERO: Foto` (= `hidrogel-auto`).
- Produces: `linkWhatsapp(mensaje: string): string` → `https://wa.me/5491134197782?text=${encodeURIComponent(mensaje)}`.
- Mapeo archivo → clave/destino (prefijo del nombre original):

| Prefijo | Destino | soloTarjeta |
|---|---|---|
| 681229031 | `hidrogel-auto.jpg` | no |
| 686898964 | `hidrogel-grupo-atardecer.jpg` | no |
| 649499575 | `hidrogel-grupo-adolescentes.jpg` | no |
| 672680386 | `hidrogel-grupo-mixto.jpg` | no |
| 672683284 | `hidrogel-grupo-familia.jpg` | no |
| 683626329 | `hidrogel-grupo-amigos.jpg` | no |
| 672694021 | `zona-gamer-pantalla.jpg` | no |
| 672679875 | `zona-gamer-pistola.jpg` | no |
| 686944255 | `futbol-grupo-cancha.jpg` | no |
| 667010837 | `futbol-grupo-arco.jpg` | no |
| 600713971 | `futbol-jugando.jpg` | no |
| 670438141 | `voley-playa-grupo.jpg` | sí |
| 605437169 | `quincho.jpg` | sí |
| 606508852 | `pileta.jpg` | sí |

  `alt` descriptivos en español con contexto local (ej. "Chico con máscara jugando hidrogel en La Revancha, Mariano Acosta").

- [ ] **Step 1: Tests que fallan:** cada `FOTOS[i].src` existe en `public/`; claves únicas; `esFotoPortadaValida("pileta") === false`; `linkWhatsapp("Hola! Quiero consultar por el Pack Año & Fin")` codifica `&` y espacios (Review Focus 5); minigolf no tiene fotos.
- [ ] **Step 2:** FAIL. **Step 3:** Mover/re-encodear fotos (borrar los originales de `public/`) e implementar. **Step 4:** PASS + suite.
- [ ] **Step 5: Commit** `feat(landing): catálogo de fotos y link de WhatsApp`.

---

### Task 5: Admin de actividades y packs

**Files:**
- Create: `src/features/landing/actions.ts`, `src/app/admin/actividades/page.tsx`, `src/app/admin/packs/page.tsx`, `src/app/admin/packs/nuevo/page.tsx`, `src/app/admin/packs/[id]/page.tsx`, componentes `ActividadForm`, `PackForm` en `src/features/landing/components/admin/`
- Modify: `src/features/shell/nav-groups.ts` (grupo `{ label: "Web", items: [{ href: "/admin/packs", label: "Packs", descripcion: "Packs de eventos que se muestran en la web.", adminOnly: true }, { href: "/admin/actividades", label: "Actividades", descripcion: "Textos, edades y reglas de cada actividad.", adminOnly: true }] }` antes de "Analíticas")

**Interfaces:**
- Consumes: Tasks 1, 2, 4.
- Produces: `actualizarActividadAction(id, input)`, `crearPackAction(input: PackInput)`, `actualizarPackAction(id, input: PackInput)` — `requireAdmin` (mismo patrón que `src/features/canchas/actions.ts`), devuelven `ActionResult`, y al éxito revalidan `/`, `/sitemap.xml` y `/packs/[slug]` (nuevo y anterior si cambió).
- Páginas con `AppShell requireRole="admin"`.
- `PackForm`: nombre, slug (con aviso "si cambiás el link, el anterior deja de funcionar"), descripción, detalles (lista editable), selector de foto de portada con miniaturas (solo `!soloTarjeta`), items (actividad + horas en pasos de 0,5 + etiqueta, reordenables), activo, orden; link "Ver en la web" a `/packs/[slug]`. Sin campo de precio.
- `ActividadForm`: descripción corta, descripción, edad mínima (vacío permitido), reglas (lista editable), activa, orden.

- [ ] **Step 1:** Implementar. **Step 2:** `pnpm lint`, `tsc`, `pnpm test`, build con `.env.test` → OK.
- [ ] **Step 3: Commit** `feat(landing): admin de actividades y packs`.

---

### Task 6: Landing `/`

**Files:**
- Modify: `src/app/page.tsx`
- Create: `src/features/landing/components/` — `LandingHeader`, `Hero`, `Actividades`, `PacksGrid`, `Galeria`, `PreguntasFrecuentes`, `Ubicacion`, `Footer`, `BotonWhatsappFlotante`, `JsonLdNegocio`
- Create: `src/features/landing/faq.ts`

**Interfaces:**
- Consumes: `listActividadesActivas`, `listPacksActivos` (Tasks 1–2), `FOTOS`/`fotosDe`/`FOTO_HERO` (Task 4), `linkWhatsapp`, `negocio`.
- Produces: `PREGUNTAS_GENERALES: { pregunta: string; respuesta: string }[]` — solo respuestas seguras que derivan a WhatsApp (cómo reservar → por WhatsApp; precios → "Te pasamos el presupuesto por WhatsApp según el pack y la cantidad de personas"; dónde queda → Mariano Acosta, Merlo, con link a Maps; qué pasa si llueve / se puede llevar comida → "Consultanos por WhatsApp y lo coordinamos"). Reutilizado por Task 7.
- `JsonLdNegocio`: `<script type="application/ld+json">` con `@type: ["LocalBusiness", "SportsActivityLocation"]`, name, url, telephone `+54 9 11 3419-7782`, address (addressLocality "Mariano Acosta", addressRegion "Buenos Aires", addressCountry "AR"), geo, sameAs (Instagram, Facebook, Maps), image.
- Contenido (estilo "Acción", ver boceto): header con logo y CTA; hero a pantalla completa con `FOTO_HERO` (`next/image` `priority`), H1 "Cumpleaños y eventos en Mariano Acosta" (keyword local en el H1), subtítulo con actividades y zonas; grilla de actividades activas (foto de `fotosDe`, minigolf con tarjeta gráfica CSS); packs activos (tarjeta con foto de portada, nombre, items resumidos, "Ver pack →"; si no hay packs, CTA a WhatsApp); "Ideal para" (cumpleaños, despedidas de año, eventos de empresa, salidas de grupo) como bloque de texto para SEO; galería; FAQ (`<details>`); ubicación con mapa embed diferido (iframe `loading="lazy"`) + "Cómo llegar"; footer con redes y WhatsApp. Botón WhatsApp flotante en mobile.
- `export const metadata` de `/`: title/description con "cumpleaños", "despedidas", "hidrogel", "Mariano Acosta, Merlo"; `alternates.canonical: "/"`; `openGraph` con imagen `FOTO_HERO`.
- La paleta oscura es local a la landing (variables CSS en el wrapper), no cambia los tokens del sistema interno.

- [ ] **Step 1:** Implementar. **Step 2:** lint, tsc, test, build (`/` estática/ISR, no ƒ) → OK.
- [ ] **Step 3: Commit** `feat(landing): página principal pública`.

---

### Task 7: Página de pack `/packs/[slug]`

**Files:**
- Create: `src/app/packs/[slug]/page.tsx`, `src/features/landing/components/PackDetalle.tsx`

**Interfaces:**
- Consumes: `getPackActivoPorSlug`, `listPacksActivos`, `armarDetallePack` (Task 2), `getFoto`, `linkWhatsapp`, `PREGUNTAS_GENERALES` (Task 6), `JsonLdNegocio`.
- `generateStaticParams` desde `listPacksActivos`; slug inexistente/inactivo → `notFound()`.
- `generateMetadata`: title `"{nombre} en Mariano Acosta, Merlo"`, description desde `descripcion` + actividades, canonical `/packs/{slug}`, OG con la foto de portada.
- Contenido: hero con foto de portada y nombre; "Qué incluye" (`armarDetallePack().incluye`); descripción; detalles (viñetas); "Reglas y requisitos" por actividad (solo las que tienen datos; "Desde X años"); FAQ general; CTA WhatsApp con `Hola! Quiero consultar por el {nombre}`; link volver a packs; otros packs activos.
- JSON-LD extra opcional: `Product`/`Offer` **no** (no hay precio); usar `BreadcrumbList` (Inicio → Packs → {nombre}).

- [ ] **Step 1:** Implementar. **Step 2:** lint, tsc, test, build → OK; con un pack activo sembrado en la DB de test, el build lista `/packs/[slug]` como SSG/ISR.
- [ ] **Step 3: Commit** `feat(landing): página de cada pack`.

---

### Task 8: Sitemap y robots

**Files:**
- Create: `src/app/sitemap.ts`, `src/app/robots.ts`
- Test: `tests/landing-seo.test.ts`

**Interfaces:**
- `sitemap()`: `/` + `/packs/{slug}` de `listPacksActivos`, URLs absolutas con `siteUrl()`, `lastModified` = `updatedAt`.
- `robots()`: en producción `allow: "/"` y `disallow` la lista de rutas internas de Global Constraints, `sitemap: ${siteUrl()}/sitemap.xml`; fuera de producción `disallow: "/"`. Leer el entorno con una función inyectable para testear.

- [ ] **Step 1: Tests que fallan:** sitemap incluye solo packs activos (Review Focus 2); robots en producción deshabilita `/admin` y `/pos` y apunta al sitemap; fuera de producción `disallow: "/"`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS + suite + build.
- [ ] **Step 5: Commit** `feat(landing): sitemap y robots`.
