# Eventos multi-espacio en la agenda — Diseño

## Contexto

La agenda actual (`docs/superpowers/specs/2026-09-18-agenda-reservas-design.md`)
modela cada reserva como una fila independiente: un `Espacio`, un rango
horario, un cliente. Funciona bien para "una persona reserva un espacio en un
horario", pero no para un caso real y frecuente del negocio: un evento donde
una misma persona ocupa **varios espacios en horarios distintos** el mismo
día (ej. cumpleaños de Martín — Zona GM 16-17h, Pinball 17-18h, Fútbol
18-19h). Hoy eso se carga como 3 reservas sueltas, repitiendo el nombre a
mano, y en el calendario aparecen como 3 bloques sin ninguna relación visible
entre sí.

## Alcance de esta versión

Confirmado con el usuario vía brainstorming:

- **Qué es un evento:** un conjunto de una o más "patas" (cada pata = espacio
  + horario), agrupadas bajo un nombre común y creadas juntas en un solo paso.
- **Alta:** un formulario nuevo y separado del de reserva individual — se
  carga el nombre del evento una vez y se le van agregando patas (espacio +
  inicio + fin) antes de guardar. Todas las patas se crean juntas o ninguna
  (atómico, mismo chequeo de solapamiento por espacio que ya existe para
  reservas sueltas).
- **Visualización:** cada pata se sigue dibujando en su columna/horario en la
  vista diaria, exactamente como una reserva — sin conectores ni colores
  especiales. Se identifican como parte de lo mismo porque las tres muestran
  el nombre del evento en el bloque.
- **Cancelación:** un solo botón cancela todas las patas del evento juntas.
  No hay cancelación de una pata individual dentro de un evento en esta
  versión.
- **Edición posterior:** fuera de alcance. Si hay que cambiar algo de un
  evento ya cargado, se cancela entero y se vuelve a cargar. No hay alta ni
  baja de patas sueltas sobre un evento existente.
- **Reservas sueltas:** el flujo actual (clic en una celda → una reserva) no
  cambia en absoluto. Un evento es un segundo camino de alta, no un
  reemplazo del primero.

## Modelo de datos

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

`Reserva` suma un campo opcional:

```prisma
model Reserva {
  // ...campos existentes sin cambios...
  eventoId String?
  evento   Evento? @relation(fields: [eventoId], references: [id])
}
```

`Usuario` gana `eventosCreados Evento[]`, mismo patrón que
`reservasCreadas`.

**Denormalización deliberada:** al crear las patas de un evento, cada
`Reserva.clienteNombre` se setea igual al `Evento.nombre` (y
`clienteTelefono`/`notas` se copian del evento). Esto es lo que hace que
`AgendaDiaria.tsx` no necesite ningún cambio de renderizado: ya muestra
`reserva.clienteNombre` en cada bloque, así que las tres patas ya aparecen
con el mismo texto sin tocar esa lógica. No hay tabla `Cliente`; el costo de
la denormalización es el mismo que ya se acepta hoy (nombre como texto
libre, sin fuente única de verdad) — es consistente con el resto del
proyecto, no un caso nuevo.

No hay campo `estado` en `Evento`: el estado vive en cada `Reserva` (igual
que hoy). "Evento cancelado" se representa como "todas sus reservas están
`cancelada`" — no hace falta duplicar el estado en dos lugares.

## Alta del evento

Nuevo botón "+ Evento" en la cabecera de `/agenda`, junto a "Vista mes".
Abre `EventoModal.tsx` (nuevo componente, hermano de `ReservaModal.tsx`, no
una variante del mismo — los campos y el flujo son distintos: N patas en
vez de 1 espacio/horario fijo).

Formulario:
- Nombre del evento, teléfono (opcional), notas (opcional).
- Lista de patas: cada una con selector de `Espacio`, `datetime-local` de
  inicio y de fin. Arranca con una fila (default: hoy a las 14:00, primer
  espacio de la lista, 1 hora de duración — mismos defaults que ya usa
  `AgendaDiaria.abrirNueva`). Botón "Agregar espacio/horario" suma filas;
  cada fila tiene "Quitar" (oculto si es la única).
- Un solo botón "Guardar evento".

**Service** (`src/features/agenda/service.ts`):

```ts
export interface CrearEventoInput {
  nombre: string
  clienteTelefono?: string
  notas?: string
  usuarioCreacionId: string
  patas: { espacioId: string; fechaInicio: Date; fechaFin: Date }[]
}

export async function crearEvento(input: CrearEventoInput) {
  // valida input.patas.length >= 1
  // valida fechaFin > fechaInicio por cada pata
  // dentro de una transacción Serializable (mismo patrón que crearReserva):
  //   - por cada pata, corre el mismo chequeo de solapamiento que
  //     crearReserva (incluye solapamientos contra otras patas del propio
  //     evento si comparten espacio, porque ya están insertadas en la misma
  //     transacción cuando se valida la siguiente)
  //   - si cualquiera choca, aborta sin crear nada
  //   - crea el Evento, después cada Reserva con eventoId + clienteNombre =
  //     input.nombre
}
```

Reutiliza el mismo manejo de `P2034` (conflicto de serialización) que
`crearReserva` ya tiene, con el mismo mensaje de "ese horario ya no está
disponible".

**Errores por pata:** si una pata se solapa, el mensaje de error reusa el
formato actual ("Ese horario se superpone con la reserva de X") sin indicar
explícitamente el número de pata — igual que hoy no se pierde información
útil (el nombre del cliente/evento en conflicto ya está en el mensaje), y
mantiene el código simple. Se puede afinar más adelante si en la práctica
resulta confuso con 4+ patas.

## Ver y cancelar el evento

`listReservasPorDia` amplía su `include` para traer, cuando corresponda, las
patas hermanas:

```ts
include: {
  espacio: true,
  evento: { include: { reservas: { include: { espacio: true } } } },
}
```

En `ReservaModal.tsx`, cuando `modal.tipo === "detalle"` y
`modal.reserva.eventoId` no es null:
- El título pasa a "Detalle del evento".
- Debajo de los datos ya existentes (nombre/teléfono/notas — que ya
  muestran lo correcto porque están denormalizados), se lista cada pata
  hermana como `Espacio — HH:MM a HH:MM`.
- El botón pasa de "Cancelar reserva" a "Cancelar evento" y llama a una
  acción nueva `cancelarEventoAction(eventoId)` en vez de
  `cancelarReservaAction(reserva.id)`.

Si `eventoId` es null, el modal se comporta exactamente igual que hoy (cero
cambios de código en ese camino).

**Service:**

```ts
export function cancelarEvento(eventoId: string) {
  return prisma.reserva.updateMany({
    where: { eventoId, estado: "confirmada" },
    data: { estado: "cancelada" },
  })
}
```

No necesita transacción `Serializable` — es un `updateMany` puro (mismo
patrón atómico que ya se usa para stock), no hay lectura-luego-escritura de
filas que no existen todavía como en la creación.

## Estructura de código

- `src/features/agenda/service.ts` — suma `crearEvento`, `cancelarEvento`.
  `listReservasPorDia` amplía su `include` (arriba).
- `src/features/agenda/actions.ts` — suma `crearEventoAction`,
  `cancelarEventoAction`, mismo patrón `requireUsuario` + `ActionResult<T>`
  que ya usan `crearReservaAction`/`cancelarReservaAction`.
- `src/features/agenda/components/EventoModal.tsx` — nuevo, alta de evento
  multi-pata.
- `src/features/agenda/components/ReservaModal.tsx` — el branch `detalle`
  suma el caso "es parte de un evento" (arriba). El branch `nueva` no
  cambia.
- `src/app/agenda/page.tsx` — botón "+ Evento" en la cabecera.
- Tipo `ReservaConEspacio` (hoy `Reserva & { espacio: Espacio }`) pasa a
  incluir `evento: (Evento & { reservas: (Reserva & { espacio: Espacio })[] }) | null`.

## Testing

Tests de integración contra la DB real (mismo enfoque que el resto del
proyecto), en un archivo nuevo `tests/agenda-eventos.test.ts`:

- Crear un evento de 3 patas en 3 espacios distintos y confirmar que las 3
  reservas quedan creadas con el mismo `eventoId` y `clienteNombre`.
- Rechazar la creación completa si una sola pata se solapa con una reserva
  `confirmada` existente (verificar que no queda ninguna pata a medio crear).
- Cancelar un evento y confirmar que las N reservas quedan `cancelada` y sus
  horarios vuelven a estar disponibles.
- Una reserva suelta (sin evento) sigue funcionando exactamente igual
  (`crearReserva`/`cancelarReserva` sin tocar, se re-corren los tests
  existentes de `tests/agenda-reservas.test.ts` sin modificarlos).

## Migración

Una migración Prisma (`prisma migrate dev --name add_eventos`) agrega
`Evento` y la columna nullable `Reserva.eventoId` — no toca filas
existentes (todas quedan con `eventoId: null`, es decir, reservas sueltas
como hasta ahora).
