# Bot de WhatsApp para eventos — Diseño

## Contexto y por qué

Hoy las consultas por eventos (cumpleaños, despedidas, salidas de grupo) llegan
al WhatsApp del complejo, **11 3419-7782** (`5491134197782`), y el personal
responde a mano: pega unos **mensajes prearmados** con toda la información de
los espacios (hidrogel, salón gaming, fútbol, pileta…), contesta dudas y,
cuando el cliente quiere concretar, gestiona la reserva.

Se quiere un bot que haga la primera parte (informar y despejar dudas) y que,
apenas el cliente quiere reservar, **derive al encargado** con un informe para
que cierre la reserva sin repreguntar.

Éxito = el cliente recibe toda la información al instante, a cualquier hora;
sus dudas se responden con lo que el dueño cargó; y el encargado solo
interviene cuando ya hay alguien listo para reservar, con un informe de qué
quiere, cuántos son, qué edades tienen y la fecha tentativa.

## Metodología (decidida por el usuario)

Misma forma de trabajo que los bots de **Gambeteando / Canchitas Ortigoza**:
**Evolution API + n8n + Gemini**. Referencia viva: workflow de n8n
**"Canchitas — Bot v2"** (`I8yiX4g1rGh5Hb2U`) y "Canchitas — Bot errores
(email)" (`zhsgcYoA7kD8LRwS`) en la instancia de n8n del usuario.

Mecánica a heredar de Canchitas:

- Webhook de Evolution → nodo "Extraer": descarta mensajes propios
  (`fromMe`), de grupos (`@g.us`) y viejos (> 180 s); transcribe audios con
  Gemini.
- Buffer de 30 s en Redis para juntar mensajes seguidos del mismo cliente, y
  lock por conversación para no responder dos veces en paralelo.
- Contexto por número en Redis (JSON con el estado de la charla).
- "Cerebro" en código: Gemini **clasifica** la intención y **extrae** datos
  (salida JSON con `responseSchema`, `temperature: 0`); el código decide qué
  hacer; Gemini **redacta** solo lo que no es texto fijo.
- Derivación a humano: mensaje al número del encargado por Evolution
  (`sendText`) y el bot se calla con ese cliente por un tiempo (en Canchitas,
  6 h vía `ctx.humano`).
- Workflow aparte de errores que avisa por email.

## Alcance de esta etapa

**Solo eventos: informar y derivar.** Reservar y cobrar la seña desde el bot
(como en Canchitas) queda **pendiente para una etapa 2** (decisión del
usuario: eventos es lo urgente).

## Objetivos

1. **Paquete de presentación.** En el primer contacto de un interesado, el
   bot manda **todos** los mensajes prearmados de presentación (hidrogel,
   salón gaming, fútbol, pileta…), en orden, **textuales**, como mensajes de
   WhatsApp separados — aunque el cliente haya preguntado por una sola
   actividad (así lo hace hoy el personal).
2. **Despejar dudas.** Después, el bot responde preguntas usando solo lo
   cargado: los mensajes prearmados, las actividades (descripción, edad
   mínima, reglas) y los packs de la web. De paso va juntando los datos del
   evento (ver Informe).
3. **Detectar intención de reservar y derivar.** Cuando el cliente muestra
   que quiere concretar ("¿tendrías para el primer finde de enero?", "¿el
   sábado 14 hay lugar?", "quiero reservar", "¿cómo señamos?"), el bot:
   - le manda el **mensaje de derivación** (editable; p. ej. "Te vamos a
     derivar al área de reservas, en unos minutos te responden por acá para
     concretar la reserva");
   - le manda al **encargado** un **informe**;
   - se **calla** con ese cliente.
   Si faltan datos, **igual deriva** (no frena al cliente con preguntas); el
   informe marca lo faltante como "sin dato".
4. **Panel para el dueño** (en el sistema de La Revancha) para cargar y
   editar esos mensajes sin tocar el bot.

### Informe al encargado (pedido por el usuario)

Datos: qué quiere reservar (motivo: cumpleaños/despedida/empresa/otro;
actividades o pack de interés), cantidad de personas, edades, fecha
tentativa, más nombre y número del cliente y notas relevantes. Formato de
referencia:

```
🔔 Quiere reservar — Laura (+54 9 11 …)
Qué: cumpleaños · Pack Cumpleaños (hidrogel + zona gamer)
Personas: 15 · Edades: 12 a 13 años
Fecha tentativa: sábado 14/12 a la tarde
Notas: pregunta si puede llevar torta
Chat: https://wa.me/549…
```

## No-objetivos (esta etapa)

- Reservar, consultar disponibilidad real o cobrar seña desde el bot (etapa 2).
- Dar **precios** (en la web tampoco hay; se pasan por WhatsApp).
- Inbox/CRM, campañas salientes, varios números.
- Alquiler común de cancha por el bot (etapa 2).

## Anti-objetivos

- Que el bot **reformule** los mensajes prearmados o invente datos (precios,
  disponibilidad, fechas, edades, reglas que no están cargadas).
- Que el bot **siga hablando** después de derivar, o encima del encargado
  cuando este ya está respondiendo a mano.
- Que repita el paquete de presentación a quien ya lo recibió.
- Claves de Gemini / Evolution / API **escritas dentro de los nodos** (en
  Canchitas lo están): acá van en credenciales/variables de n8n.

## Decisiones tomadas por mí (revisables)

### Etapas de la conversación (en el contexto de Redis)

`nuevo` → `presentado` → `derivado` (con marca de tiempo).

- **nuevo**: el primer mensaje de un interesado dispara el paquete de
  presentación. Si en ese mismo primer mensaje ya hay una pregunta concreta,
  después del paquete se responde la pregunta. Si ya trae intención de
  reservar (p. ej. "quiero reservar un cumple el 14"), se manda el paquete
  **y** se deriva.
- **presentado**: responde dudas; acumula datos del evento; deriva al
  detectar intención de reservar.
- **derivado**: el bot no responde. Vuelve a `presentado` (no a `nuevo`: el
  paquete no se repite) cuando pasa el **tiempo de silencio** (configurable,
  default 12 h).
- Si el **encargado escribe a mano** en el chat (mensaje `fromMe` que no
  envió el bot), el bot pasa ese chat a `derivado` también. Para distinguir
  los mensajes del bot de los del celular, el flujo guarda en Redis los IDs
  de los mensajes que envía por Evolution y compara.
- El paquete se manda **una sola vez por número** (se recuerda aunque expire
  el contexto de la charla: clave aparte sin vencimiento o con vencimiento
  largo).

### Intenciones que clasifica Gemini

`info_evento` (interés general / quiere saber), `duda` (pregunta concreta),
`quiere_reservar` (fecha, disponibilidad, "reservar", "señar"), `precio`
(cuánto sale) → **se trata como quiere_reservar** (el precio lo pasa el
encargado), `humano` (pide hablar con una persona) → deriva,
`alquiler_cancha` (alquiler común de fútbol, no evento) → deriva directo con
un aviso corto ("consulta por alquiler de cancha: …") **sin** mandar el
paquete de eventos, `saludo`, `otro`.

Extracción (acumulativa en el contexto): `motivo`, `actividades` (lista),
`pack`, `personas`, `edades` (texto libre: "12 a 13", "adultos"),
`fechaTentativa` (texto libre + fecha ISO si es inequívoca), `nombre`,
`notas`.

### Respuestas a dudas

Gemini redacta con **solo** este material en el prompt: textos de los
mensajes de presentación, actividades activas (nombre, descripción, edad
mínima, reglas), packs activos (qué incluyen, detalles; **sin precios**),
datos del negocio (ubicación Mariano Acosta, Merlo; link de Maps; Instagram).
Si la respuesta no está en ese material: dice que lo confirma el área de
reservas y ofrece derivar (no inventa). Tono: rioplatense, breve, como el
personal.

### Panel (sistema La Revancha, Next.js) — sección "Bot"

Grupo de navegación nuevo **"Bot"** (solo admin) con una página que tiene:

- **Mensajes de presentación**: lista ordenable; cada uno con título interno
  (p. ej. "Hidrogel"), texto, activo/inactivo (p. ej. pileta solo en
  verano). Se mandan en ese orden.
- **Mensaje de derivación** (texto).
- **Mensaje de alquiler de cancha** (texto que recibe quien pregunta por
  alquiler común antes de derivar).
- **Configuración**: bot activo/pausado (interruptor general), WhatsApp del
  encargado que recibe los informes, horas de silencio tras derivar.

Modelo (Prisma): `MensajeBot { id, tipo: presentacion | derivacion |
alquiler_cancha, titulo, texto, orden, activo, updatedAt }` y `ConfigBot`
singleton `{ activo, whatsappEncargado, horasSilencio }`. Se siembra con
textos de ejemplo marcados como borrador hasta que el dueño cargue los
reales (el cliente todavía no pasó los mensajes que usan hoy).

### API para n8n

`GET /api/bot/conocimiento`, autenticada con header `x-api-key` contra la
variable de entorno `BOT_API_KEY` (no con login). Devuelve en un JSON: config
del bot, mensajes por tipo y orden (solo activos), actividades activas con
descripción/edad/reglas, packs activos (sin precio) y datos del negocio. El
proxy de auth deja pasar `/api/bot/*` (la ruta valida la clave ella misma).
n8n lo pide en cada conversación (o lo cachea en Redis 5 min).

### n8n — workflow "La Revancha — Bot eventos"

Copia estructural de "Canchitas — Bot v2" adaptada:
Webhook → Extraer → ¿multimedia? → buffer 30 s → lock → leer contexto →
leer conocimiento (API) → clasificar (Gemini JSON) → Cerebro (código) →
guardar contexto → enviar (uno o varios mensajes, en orden, con una pausa
corta entre cada uno).

- Lock por conversación **en Redis** (SET NX con TTL), sin depender de un
  backend como en Canchitas.
- Claves de Redis con prefijo `larevancha:` para no chocar con Canchitas si
  comparten Redis.
- Imágenes/stickers/documentos: el bot responde pidiendo que lo escriban por
  texto (no hay comprobantes en esta etapa).
- Errores: workflow de errores por email como el de Canchitas.
- Evolution: **instancia nueva** (p. ej. `larevancha`) vinculada al número
  11 3419-7782 escaneando el QR desde el WhatsApp Business del celular
  (queda como dispositivo vinculado; el celular sigue funcionando).
- Modelo Gemini: el mismo que usa Canchitas, con la misma cadena de
  reintentos/fallback de modelos.

### Puesta en marcha y contactos existentes (decisión mía tras la revisión)

- **El paquete se manda por intención, no por ser el primer mensaje**: solo
  si el mensaje es de interés en eventos (`info_evento`, `duda` sobre
  eventos, `quiere_reservar` de un evento). Un cliente de siempre que
  escribe por otra cosa (cancha, un saludo, "llego tarde") no recibe el
  paquete: si no es un tema de eventos, el bot deriva o responde breve.
- **Al activar el bot**, los chats con actividad del personal en los últimos
  7 días arrancan como `derivado` (se leen de Evolution, p. ej. con la lista
  de chats de la instancia), para que el bot no se meta en conversaciones
  que el personal ya está atendiendo.
- **Modo prueba**: en la configuración del bot, una lista de números de
  prueba; con el modo prueba encendido, el bot **solo** responde a esos
  números (el resto lo ignora). Se usa para probar en el número real antes
  de abrirlo a todos.
- **Números excluidos**: lista en la configuración (dueño, personal,
  proveedores) a los que el bot nunca responde.

`ConfigBot` suma: `modoPrueba Boolean`, `numerosPrueba String[]`,
`numerosExcluidos String[]`.

### Dónde vive cada parte (respondido por el proyecto)

- El panel y la API están en producción en **Vercel**:
  `https://larevancha.gruponaro.com.ar` (base Postgres en Neon). n8n llama a
  `https://larevancha.gruponaro.com.ar/api/bot/conocimiento` por internet;
  `BOT_API_KEY` se configura en las variables de entorno de Vercel y como
  credencial en n8n.
- Antes de desplegar el panel nuevo hay que aplicar su migración a la base
  de producción (mismo procedimiento que en `docs/despliegue-landing.md`).
- n8n, Evolution y Redis: los mismos servidores que usa Canchitas.

### Respuestas del usuario tras la revisión

- **Informe al encargado:** durante la etapa de prueba va al **número
  personal del usuario** (se carga en `ConfigBot.whatsappEncargado` desde el
  panel; no se escribe en el código). Es distinto del número del complejo,
  así que el informe sale por Evolution desde la instancia del complejo hacia
  ese número. Ese número también va en `numerosExcluidos` y en
  `numerosPrueba`. Los mensajes que el bot manda (incluido el informe) quedan
  registrados por ID para que nunca cuenten como "el encargado escribió a
  mano".
- **Mensajes prearmados: solo texto.** `MensajeBot` queda con texto; no hay
  fotos ni videos en esta etapa.

## Riesgos aceptados

- Evolution usa una conexión no oficial (tipo WhatsApp Web): riesgo de
  bloqueo del número por parte de WhatsApp. Es el método que el usuario ya
  usa en otros complejos.

## Lo que queda para quien construye

- Redacción exacta de los prompts de clasificación y de respuesta.
- UI de la sección "Bot" (seguir estilo de `/admin/actividades`).
- Cómo cachear el conocimiento en n8n.
- Pausa entre mensajes del paquete.

## Referencias

- n8n: "Canchitas — Bot v2" (`I8yiX4g1rGh5Hb2U`), "Canchitas — Bot errores
  (email)" (`zhsgcYoA7kD8LRwS`).
- Panel: `src/features/landing/service.ts` (actividades y packs),
  `src/features/landing/negocio.ts`, `src/features/auth/rutas-publicas.ts`,
  `src/features/shell/nav-groups.ts`.
- Spec de la landing: `docs/superpowers/specs/2026-11-12-landing-publica-design.md`.
