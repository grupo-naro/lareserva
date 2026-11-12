# Landing pública y packs de eventos — Diseño

## Contexto y por qué

Hoy todo el sitio de La Revancha Club House pide login y `/` es el panel interno
("¿Qué querés hacer?"). El complejo no tiene presencia web propia para captar
clientes: las consultas llegan por Instagram/WhatsApp sin una página que muestre
qué hay y despeje dudas.

Se quiere una **landing pública** orientada a **eventos** — cumpleaños,
despedidas, fiestas de fin de año, salidas de grupo — que:

1. Muestre las actividades del complejo con fotos reales.
2. Muestre **packs** armados por el dueño (ej. "Pack Cumpleaños: 2 h hidrogel +
   1 h zona gamer + 2 h fútbol").
3. Tenga una **página por pack** que conteste todas las dudas (qué incluye,
   reglas, edades, normas) para que el cliente llegue a WhatsApp ya decidido.
4. Posicione en Google para búsquedas locales ("cumpleaños hidrogel Merlo",
   "despedida de año Marcos Paz", etc.).

Éxito = alguien busca en Google o recibe el link, entiende en segundos qué
ofrece La Revancha, entra al pack que le sirve, no le queda ninguna duda y
escribe por WhatsApp con el pack ya nombrado.

## Datos del negocio (del usuario)

- Nombre: **La Revancha Club House**.
- Ubicación: **Mariano Acosta, Merlo** (provincia de Buenos Aires).
  Coordenadas de la ficha de Google: **-34.7056585, -58.7903214**.
  Zonas de influencia a mencionar: Merlo, Marcos Paz, Moreno, General Rodríguez.
- WhatsApp: **11 3419-7782** (→ `5491134197782` para `wa.me`).
- Instagram: https://www.instagram.com/larevancha.clubhouse
- Facebook: https://www.facebook.com/LaRevanchaClubHouse/
- Google Maps: https://maps.app.goo.gl/3SiEdVHAnhE5qyGG6

## Objetivos

- `/` pública: landing de eventos.
- `/packs/[slug]` pública: detalle de cada pack activo.
- Admin para que el dueño gestione **actividades** (texto y reglas) y **packs**.
- SEO local sólido.
- El panel interno actual se muda a **`/admin`**.

## No-objetivos

- **Precios en la web.** El precio no aparece en ningún lado; se habla por
  WhatsApp (decisión explícita del usuario).
- Reserva o pago online, formularios de contacto, chat propio.
- Subida de fotos desde el admin (las fotos son fijas en el código — decisión
  explícita del usuario).
- Blog, multi-idioma.
- Mostrar disponibilidad de la agenda/canchas en la web pública.

## Anti-objetivos

- Que la landing exponga algo del sistema interno (datos de reservas, clientes,
  caja) o que una ruta interna quede pública por error.
- Que se vea como un template genérico: tiene que transmitir la energía de las
  fotos (hidrogel, grupos, adrenalina).
- Que el cliente termine la página de un pack con dudas básicas (edad mínima,
  qué llevar, cuánto dura) y tenga que preguntarlas igual.
- Que sea lenta en el celular (la mayoría llega desde Instagram/WhatsApp en
  el teléfono).

## Lo decidido con el usuario

### Estilo visual: "Acción" (elegido entre dos direcciones)

Boceto: `.superpowers/brainstorm/2038-1794514015/content/direccion-visual.html`
(opción A).

- Fondo oscuro (casi negro verdoso), texto claro.
- Portada a pantalla completa con foto real y degradado oscuro hacia el texto;
  la foto del chico con máscara apuntando a través de la ventana de un auto
  oxidado es la candidata para la portada.
- Títulos grandes, en mayúsculas, con mucho peso; acentos con los colores del
  logo (verde, rojo, azul, naranja).
- Botón de WhatsApp verde, siempre visible (en el celular, flotante/fijo).
- Tarjetas de actividades con foto y el nombre encima.
- Tarjetas de pack con borde de acento y "Ver pack →".

### Actividades (7)

Hidrogel (juego con pistolas de bolitas de gel — **no es paintball**), zona
gamer (pistolas de luz frente a pantallas, iluminación verde), fútbol (cancha
de 9 que se divide en tres de 6), vóley playa (cancha de arena), minigolf,
quincho (al aire libre, techo de paja), pileta (temporada de verano).

- Las **reglas se cargan por actividad**, no por pack: el dueño escribe una vez
  las reglas del hidrogel (edad mínima, equipo, etc.) y aparecen en todo pack
  que lo incluya. (Propuesto y aprobado por el usuario.)
- El dueño edita desde el admin: descripción, edad mínima y reglas de cada
  actividad.

### Packs

- Los crea, edita, activa/desactiva y ordena **el dueño desde el admin**.
- Cada pack tiene: nombre (ej. "Pack Cumpleaños", "Pack Verano", "Pack
  Despedida de Año"), una descripción, la lista de actividades que incluye con
  sus **horas** (ej. hidrogel 2 h, zona gamer 1 h, fútbol 2 h), y una foto de
  portada elegida de entre las fotos fijas.
- Un pack puede incluir quincho y pileta como actividades más.
- La landing muestra solo los packs activos.

### Página de pack (`/packs/[slug]`)

Contiene todo para despejar dudas: qué incluye y cuántas horas de cada cosa, la
descripción del pack, las **reglas de cada actividad incluida** (edad mínima,
normas de pileta, etc.), preguntas frecuentes y botón de WhatsApp con mensaje
precargado: "Hola! Quiero consultar por el {nombre del pack}".

### Fotos

Fijas en el código. El usuario dejó 14 fotos en `public/` (nombres tipo
Instagram `6xxxx_n.jpg`, 962–2048 px). Inventario:

| Archivo (prefijo) | Contenido | Actividad |
|---|---|---|
| 681229031 | Chico con máscara apuntando por la ventana de un auto oxidado (vertical) | Hidrogel — portada |
| 686898964 | Grupo de chicos/adolescentes con pistolas de gel (horizontal, luz cálida) | Hidrogel |
| 649499575 | Grupo grande de adolescentes posando (horizontal, 2048) | Hidrogel |
| 672680386 | Grupo mixto jóvenes posando (horizontal) | Hidrogel |
| 672683284 | Grupo familiar mixto (horizontal) | Hidrogel |
| 683626329 | Grupo de jóvenes varones (horizontal) | Hidrogel |
| 672694021 | Nena jugando zona gamer, luz verde (vertical) | Zona gamer |
| 672679875 | Detalle pistola de luz frente a pantalla (vertical) | Zona gamer |
| 686944255 | Chicos posando en la cancha (horizontal) | Fútbol |
| 667010837 | Grupo de chicos y adultos en el arco (horizontal, 2048) | Fútbol |
| 600713971 | Chicos jugando en la cancha (horizontal) | Fútbol |
| 670438141 | Grupo en cancha de vóley de arena (vertical, logo encima) | Vóley playa |
| 605437169 | Quincho al aire libre (vertical, texto "Quincho al aire libre" y logo) | Quincho |
| 606508852 | Pileta (vertical, texto "Reserva ahora! + WhatsApp" y logo) | Pileta |

**Minigolf no tiene foto** (la que había se eliminó). Se muestra sin foto (o
con un tratamiento gráfico) hasta que el usuario pase una.

### SEO

- Títulos y descripciones orientados a búsquedas locales de eventos.
- Datos estructurados de negocio local (dirección, coordenadas, teléfono,
  redes).
- Sitemap y robots; página de pack indexable por separado.
- Imágenes optimizadas.
- Vista previa linda al compartir el link (WhatsApp/Instagram).

### Panel interno

- Pasa de `/` a **`/admin`**. Todo lo interno sigue requiriendo login.

## Decisiones tomadas por mí (revisables)

- **Modelo de datos:**
  - `Actividad`: `slug` (fijo, uno de los 7), `nombre`, `descripcionCorta`
    (una línea para la tarjeta), `descripcion` (párrafo), `edadMinima Int?`,
    `reglas String[]` (lista de ítems), `orden`, `activa Boolean`. Se crean
    las 7 por migración/seed con textos iniciales razonables; el dueño los
    corrige.
  - `Pack`: `slug` (único, generado del nombre, editable), `nombre`,
    `descripcion`, `fotoPortada` (clave de una foto fija), `activo`, `orden`,
    `items PackItem[]`.
  - `PackItem`: `packId`, `actividadId`, `horas Decimal/Float?` (puede no
    tener horas, ej. "quincho" o "pileta" toda la tarde), `orden`.
  - Las actividades **no** son los `Espacio`s de la agenda: es contenido de
    marketing (la cancha de 9/6 son 4 espacios pero una sola actividad
    "Fútbol"). Independientes a propósito.
- **Fotos:** se renombran y mueven a `public/fotos/<actividad>-<n>.jpg` con
  nombres descriptivos (mejor SEO de imágenes) y un catálogo en código
  (`src/features/landing/fotos.ts`) con `clave`, `src`, `alt` en español,
  `actividad`, `orientacion`. Se sirven con `next/image`.
- **Preguntas frecuentes:** un set general fijo en código (cómo reservar, se
  paga seña, qué pasa si llueve, se puede llevar comida/torta, estacionamiento,
  etc.) más las reglas de cada actividad. *Los textos de las FAQ que dependan
  del negocio (lluvia, comida) se dejan como borrador marcado para que el
  usuario los confirme antes de publicar.*
- **Rutas públicas:** `/`, `/packs/[slug]`, `/sitemap.xml`, `/robots.txt`,
  imágenes OG y los archivos de `public/`. El `proxy` (auth) deja pasar solo
  esas; todo lo demás sigue protegido. El login después de entrar redirige a
  `/pos` (como hoy); los links internos que apuntan a `/` (logo del TopBar,
  redirect de `AppShell` por rol, `cambiar-password`) pasan a `/admin`.
- **Admin:** `/admin` (panel actual), `/admin/actividades`,
  `/admin/packs` (+ alta/edición). Solo rol admin. Nav group "Web" en
  `NAV_GROUPS` con "Actividades" y "Packs".
- **Render:** landing y páginas de pack se generan estáticas y se revalidan
  cuando el dueño guarda una actividad o pack (sin pedir login, rápidas).
- **Metadata raíz:** el `layout.tsx` raíz hoy dice "Gestión de cantina y
  stock"; pasa a metadata pública del negocio, y las páginas internas tienen
  la suya (o `noindex`).
- **Dominio (dado por el usuario):** hoy el sitio vive en
  **https://larevancha.gruponaro.com.ar/** (el mismo host sirve la web
  pública y el sistema interno). Canonical, sitemap, OG y JSON-LD usan
  `NEXT_PUBLIC_SITE_URL`, con ese dominio como valor por defecto, para poder
  cambiarlo si después hay uno propio. Como comparten host: todas las páginas
  internas llevan `noindex` y `robots.txt` deshabilita `/admin`, `/pos`,
  `/comandas`, `/agenda`, `/canchas`, `/login`, `/cambiar-password`, `/api`.
  Fuera de producción (previews de Vercel) todo el sitio va con `noindex`.
- **Mapa:** embed de Google Maps (iframe con lazy-load) o link "Cómo llegar";
  el embed carga diferido para no penalizar velocidad.

## Decisiones tras la revisión (mías, revisables)

- **`/admin` es para cualquier usuario logueado** (es el panel "¿Qué querés
  hacer?" de hoy, que ya filtra los ítems por rol). Las subpáginas admin-only
  siguen igual. "Actividades" y "Packs" son admin-only.
- **Revalidación:** bajo demanda (`revalidatePath` de `/` y `/packs/[slug]`
  al guardar). Las rutas públicas no deben leer sesión/cookies (ni en el
  layout ni en el proxy) para poder ser estáticas; quien construye verifica
  esto contra la doc de Next 16 del repo.
- **Slugs:** se generan del nombre al crear y se pueden editar, sin historial
  de redirecciones (el admin avisa que cambiar el slug cambia el link). Los
  packs **no se borran, se desactivan**; uno inactivo da 404 y sale del
  sitemap.
- **Contenido sensible:** las actividades se crean con descripción genérica,
  `edadMinima` vacía y sin reglas — no se publican edades ni normas inventadas.
  Lo que no está cargado simplemente no se muestra. Las FAQ generales fijas no
  afirman políticas del negocio que no conocemos (lluvia, comida, seña):
  responden con lo seguro y derivan a WhatsApp; el usuario puede pedir
  ajustarlas.
- **Actividad desactivada:** sale de la grilla de la landing; si un pack la
  incluye, sigue apareciendo en ese pack (el dueño decide). Las 7 actividades
  no se borran, solo se editan, desactivan y reordenan.
- **Minigolf sin foto:** tarjeta gráfica en CSS (icono + color de acento),
  sin asset dedicado.
- **Horas:** número con pasos de 0,5 (opcional) + etiqueta de texto opcional
  por ítem (ej. "toda la tarde"). Si no hay horas ni etiqueta, solo el nombre.
- **Detalles del pack:** campo opcional `detalles String[]` (viñetas libres:
  "Hasta 20 chicos", "Traé ropa cómoda", "Incluye mesa en el quincho") para lo
  que no cubren las reglas por actividad.
- **Mapa:** embed de Google Maps diferido (se carga al acercarse) + link
  "Cómo llegar".
- **Fotos con texto/logo encima** (quincho, pileta, vóley): solo en tarjetas
  y galería, nunca como portada. Se les quitan los metadatos EXIF al
  moverlas.

## Lo que queda para quien construye

- Composición exacta de secciones y responsive, dentro de la dirección "Acción".
- Tipografía (una display fuerte para títulos + la actual para texto).
- Textos de marketing (rioplatense, directos).
- Forma del admin de packs (seguir estilo de `/admin/productos` / espacios).

## Referencias en el código

- `src/proxy.ts` — matcher de auth.
- `src/app/page.tsx` — panel actual (se mueve a `/admin`).
- `src/app/layout.tsx` — metadata raíz.
- `src/features/shell/nav-groups.ts`, `TopBar.tsx`, `AppShell.tsx`.
- `src/app/login/actions.ts`, `src/app/cambiar-password/actions.ts`.
- Fotos en `public/*.jpg`; logo `public/logo.png`.
