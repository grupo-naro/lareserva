# Agenda de reservas multi-espacio — Diseño

## Contexto

`CONTEXT.md` define tres módulos: Fase 1 (Cantina & Stock/POS, ya construida),
Fase 2 (Agenda unificada multi-espacio — este documento) y Fase 3 (Bot de
WhatsApp + CRM). El complejo tiene varios espacios reservables: quincho,
pileta, zona gamer, paintball, cancha de fútbol. Hoy no existe ningún
mecanismo para agendar ni para evitar que dos clientes reserven el mismo
espacio al mismo tiempo — se maneja fuera del sistema.

## Alcance de esta versión

Confirmado con el usuario vía brainstorming:

- **Quién reserva:** solo staff (admin y cajero) cargan reservas cuando el
  cliente llama o escribe. No hay reserva online por el cliente en esta fase
  (eso queda para cuando exista el bot de WhatsApp).
- **Granularidad:** una sola entidad de reserva sirve tanto para turnos
  horarios cortos (cancha, paintball) como para eventos de día completo
  (quincho, pileta, zona gamer) — la diferencia es solo el rango de fecha/hora
  que carga el staff, no dos modelos separados.
- **Sin señas/plata:** esta versión solo agenda y bloquea el espacio. El
  registro de señas/pagos queda para una fase posterior, sin que el modelo
  actual lo bloquee.
- **Sin recurrencia:** cada reserva es un evento suelto. Turnos fijos
  semanales se cargan a mano por ahora.
- **Cliente como texto libre:** nombre/teléfono en la propia reserva, no un
  modelo `Cliente` aparte — eso se formaliza cuando llegue la fase de CRM.
- **Espacios administrables:** `Espacio` es una entidad (como `Producto`), no
  un enum fijo — el admin puede agregar/renombrar/desactivar espacios (ej.
  sumar "Cancha 2") sin requerir una tarea de código.
- **Acceso:** admin y cajero, igual que Cantina — es trabajo operativo del día
  a día, no una función administrativa sensible como Usuarios o Caja.
- **Fuera de alcance, explícitamente:** señas/plata, recurrencia, reserva
  online del cliente, conexión con `Comanda` (aunque `Comanda.tipo: evento`
  ya está pensado para engancharse a esto en una fase futura — no se toca en
  esta versión).

## Modelo de datos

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
  id               String        @id @default(cuid())
  espacioId        String
  espacio          Espacio       @relation(fields: [espacioId], references: [id])
  fechaInicio      DateTime
  fechaFin         DateTime
  clienteNombre    String
  clienteTelefono  String?
  estado           EstadoReserva @default(confirmada)
  notas            String?
  usuarioCreacionId String
  usuarioCreacion  Usuario       @relation(fields: [usuarioCreacionId], references: [id])
  createdAt        DateTime      @default(now())

  @@index([espacioId, fechaInicio])
}
```

`Usuario` gana una relación inversa `reservasCreadas Reserva[]`, siguiendo el
mismo patrón que ya tiene con `MovimientoStock`, `Comanda`, etc.

### Invariantes

- `fechaFin` debe ser posterior a `fechaInicio` (validado en el service, no a
  nivel de base — Postgres/Prisma no tiene un check constraint declarativo
  simple para esto sin SQL crudo, y el resto del proyecto valida invariantes
  de negocio en el service, no en el schema).
- **Sin superposición:** dos reservas `confirmada` del mismo `espacioId` no
  pueden tener rangos que se crucen. Se valida así: `existeSolapamiento =
  fechaInicioA < fechaFinB AND fechaFinA > fechaInicioB`. Una reserva
  `cancelada` no cuenta para este chequeo (libera el horario).

## Prevención de doble reserva (concurrencia)

Mismo patrón atómico que ya usa el proyecto para stock (`updateMany` +
`gte` + chequeo de `count`) y para caja (`$transaction` con
`isolationLevel: "Serializable"`): `crearReserva` corre dentro de una
transacción serializable que:

1. Busca reservas `confirmada` del mismo espacio que se superpongan con el
   rango pedido.
2. Si encuentra alguna, aborta con un error claro (qué reserva choca).
3. Si no, crea la nueva reserva.

`Serializable` es necesario acá (a diferencia de un `updateMany` atómico como
en stock) porque la validación es sobre **filas que todavía no existen**
(no hay una fila propia para bloquear con un `WHERE ... FOR UPDATE`
implícito) — el riesgo es que dos transacciones concurrentes lean "no hay
solapamiento" al mismo tiempo y ambas inserten. `Serializable` hace que
Postgres aborte una de las dos con un error de serialización, que el service
debe capturar y traducir a "Ese horario ya no está disponible, otra reserva
lo tomó" (mismo espíritu que el manejo de concurrencia que ya existe en
`abrirCaja`/`cerrarCaja`).

## Vista y UX

**Vista principal: agenda diaria con una columna por espacio.**

- Selector de fecha arriba (flechas día anterior/siguiente + input de fecha),
  default: hoy.
- Grilla con eje de horas vertical (ej. 8:00 a 24:00, configurable si hace
  falta) y una columna por `Espacio` activo, ordenadas por `orden`.
- Cada `Reserva` del día se dibuja como un bloque posicionado/alto según su
  rango horario, con nombre del cliente visible.
- Una reserva de día completo (quincho/pileta) se dibuja como un bloque que
  ocupa toda la columna ese día.
- Click en un hueco libre de una columna pre-carga espacio + horario
  aproximado en el formulario de alta rápida.
- Click en una reserva existente abre un modal de detalle (mismo patrón que
  `ProductoDetalleModal`/`UsuarioDetalleModal`): ver cliente/teléfono/notas,
  cancelar la reserva.

Las reservas `cancelada` no se dibujan en la agenda diaria (solo las
`confirmada` ocupan lugar visualmente) — cancelar libera el horario tanto
para el chequeo de solapamiento como para la vista. Una reserva que cruza
medianoche (ej. un evento de 20:00 a 02:00) se dibuja en la columna del día
de su `fechaInicio`, extendiéndose visualmente hasta el borde inferior de la
grilla; no se duplica en el día siguiente.

**Vista secundaria: mes**, solo como navegación — una grilla mensual liviana
(cantidad de reservas por día, sin detalle) para saltar rápido a un día
ocupado o libre. Al clickear un día, lleva a la vista diaria de ese día. No
reemplaza la vista diaria como lugar de trabajo.

## Estructura de código (seguir el patrón existente)

- `src/features/agenda/service.ts` — `crearReserva`, `cancelarReserva`,
  `listReservasPorDia(espacioId?, fecha)`, `listEspacios`, `crearEspacio`,
  `actualizarEspacio` (activar/desactivar, renombrar — mismo patrón CRUD que
  `productos/service.ts`).
- `src/features/agenda/actions.ts` — wrappers `'use server'`, `requireUsuario`
  (no `requireAdmin`, ya que cajero también tiene acceso) resolviendo el
  usuario vía `auth()`.
- `src/features/agenda/components/` — `AgendaDiaria.tsx` (grilla de columnas),
  `ReservaModal.tsx` (alta/detalle), `SelectorFecha.tsx`, `VistaMes.tsx`.
- `src/app/agenda/page.tsx` — vista diaria (`?fecha=YYYY-MM-DD`), `AppShell`
  sin `requireRole` (admin y cajero).
- `src/app/agenda/mes/page.tsx` — vista mensual.
- `src/app/admin/espacios/page.tsx` — CRUD de espacios, `requireRole="admin"`
  (esto sí es administrativo: agregar/desactivar un espacio no es tarea de
  cajero).
- Nav: grupo nuevo "Eventos" en `TopBar.tsx`, con ítems "Agenda" (no
  `adminOnly`) y "Espacios" (`adminOnly: true`).

## Testing

Tests de integración contra la DB real (mismo enfoque que el resto del
proyecto), cubriendo:

- Crear una reserva simple y listarla en su día.
- Rechazar una reserva que se superpone con otra `confirmada` del mismo
  espacio (distintos casos de solapamiento: exacto, parcial al inicio,
  parcial al final, contenida adentro).
- Permitir reservas superpuestas en **espacios distintos**.
- Permitir una reserva nueva en el mismo horario si la anterior está
  `cancelada`.
- Cancelar una reserva y verificar que libera el horario para una nueva.
- CRUD de `Espacio` (crear, listar solo activos donde corresponda,
  desactivar).

## Migración

Una migración Prisma (`prisma migrate dev --name add_agenda`) agrega
`Espacio` y `Reserva` sin tocar ninguna tabla existente — no hay riesgo de
romper Cantina.
