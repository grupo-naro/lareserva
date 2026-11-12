# Alquiler de canchas de fútbol — Diseño

## Contexto y por qué

El complejo tiene **una cancha física de fútbol 9 que se divide en tres
canchas de fútbol 6** (6A, 6B, 6C). Hoy la cancha es un `Espacio` más dentro
de la agenda de eventos. Funciona para los eventos (un cumpleaños que usa la
cancha una hora), pero no para el negocio diario de la cancha: **el alquiler
suelto** ("¿tenés cancha hoy a la noche?").

El dueño quiere:

1. Un **calendario de canchas aparte** de la agenda de eventos, pensado para
   cargar rápido alquileres de una hora.
2. Que el sistema entienda que la 9 y las tres de 6 son **la misma cancha
   física**: alquilar la 9 bloquea las tres de 6, y alquilar cualquier 6
   bloquea la 9 (las otras dos 6 siguen libres).
3. Que los **eventos sigan pudiendo usar la cancha** (normalmente una de 6),
   y que ese uso aparezca y bloquee en el calendario de canchas.
4. **Registrar la plata** de cada alquiler (seña + resto) para que entre a la
   caja y para sacar estadísticas.

Éxito = el encargado atiende un mensaje, mira la grilla del día, ve qué está
libre, carga el alquiler con la seña en segundos, y a fin de mes el dueño ve
cuánto facturó la cancha, qué horarios y qué canchas se usan más y cuántas
reservas se cancelan.

## Objetivos

- Pantalla nueva "Canchas" con grilla diaria por hora.
- Regla de solapamiento física 9 ↔ 6, aplicada tanto a alquileres como a
  eventos.
- Precio y seña configurables por el dueño; cobro en dos pasos (seña, resto)
  que impacta en la caja.
- Estadísticas de la cancha.

## No-objetivos (esta versión)

- **Turnos fijos / reservas recurrentes semanales.** Decidido explícitamente:
  solo reservas sueltas día por día.
- Precios distintos por día u horario (el precio es fijo por tipo de cancha).
- Duraciones distintas de una hora o inicios a "y media".
- Reserva online por parte del cliente final, bot de WhatsApp.
- Devolución de señas (ver "Cancelación").
- Edición de un alquiler ya cargado (cambiar de cancha/horario): se cancela y
  se vuelve a cargar, igual que los eventos hoy.

## Anti-objetivos (sería un fracaso aunque "funcione")

- Que se pueda alquilar una 6 encima de la 9 (o al revés), o encima de un
  evento. La doble reserva de la cancha es el problema número uno a evitar.
- Que cargar un alquiler sea más lento que anotarlo en un cuaderno.
- Que cambiar el precio en la configuración altere lo facturado en reservas
  ya cargadas (rompería las estadísticas).
- Que la plata de la cancha no aparezca en el cierre de caja.

## Lo decidido con el usuario

### Grilla (pantalla "Canchas")

- Vista **diaria**, filas = horas (bloques de 1 hora), **tres columnas: 6A,
  6B, 6C**. Elegido sobre la alternativa de cuatro columnas (9 + 6A/B/C).
- Un alquiler de la **9** se dibuja como **un bloque ancho que ocupa las tres
  columnas** en esa hora.
- Un evento que usa una cancha se dibuja en su columna (o las tres si usa la
  9), con el nombre del evento y estilo distinguible de un alquiler
  (en el boceto: violeta para evento, verde para 6, azul para 9).
- Tocar un hueco libre abre el alta de alquiler con cancha y hora ya
  completadas. Tiene que poder elegirse "alquilar como 9" desde una hora en
  que las tres 6 estén libres.
- Navegación entre días igual que la agenda actual (selector de fecha).

### Alquiler

- Siempre **1 hora en punto**.
- Datos: cancha (6A, 6B, 6C o 9), fecha y hora, nombre del cliente,
  teléfono, notas.
- **Precio:** se autocompleta con el precio configurado para el tipo (6 o 9);
  quien carga puede modificarlo para esa reserva. El precio queda guardado
  en la reserva (no se recalcula si cambia la configuración).

### Cobro

- Flujo real: el cliente escribe → se carga la reserva y se pide seña → el
  cliente manda la seña → el día que juega paga el resto.
- Se registran **pagos a cuenta** de la reserva: medio (efectivo /
  transferencia, mismos que la cantina) y monto. Normalmente dos (seña y
  resto), pero se admiten varios.
- Se ve en todo momento el **saldo** (precio − pagado) y si la reserva está
  sin seña / señada / pagada.
- El **monto de seña sugerido** es configurable por el dueño; se puede cargar
  otro monto.

### Configuración (solo admin)

- Precio por hora cancha de 6.
- Precio por hora cancha de 9.
- Monto de seña sugerido.

### Eventos

- Al armar un evento se puede elegir 6A, 6B, 6C (lo usual) o la 9 como
  espacio de una pata. La regla 9 ↔ 6 aplica igual.
- El espacio actual se llama **"Fútbol"** (el usuario confirmó que es el
  único espacio de cancha). La migración lo busca por ese nombre
  (sin distinguir mayúsculas ni tilde) y, si no lo encuentra o encuentra más
  de uno, no migra y avisa en lugar de adivinar.
- El espacio "Fútbol" actual se reemplaza por estas cuatro opciones. Las
  reservas existentes sobre el espacio viejo se migran a la **9** (no se
  pierde nada; el usuario no objetó esto).

### Estadísticas (solo admin)

Pedidas por el usuario:

- Facturación de la cancha por mes.
- Horarios más usados.
- Qué cancha se alquila más (6A / 6B / 6C / 9).
- Cuántas reservas se cancelan.

## Decisiones tomadas por mí (revisables)

- **Cancelación y seña:** cancelar un alquiler lo marca `cancelada` y libera
  el horario; los pagos ya registrados **quedan** (la seña no se devuelve).
  Supuesto planteado al usuario y no objetado; si alguna vez se devuelve, es
  un egreso manual de caja.
- **Modelado:** los cuatro modos de cancha son `Espacio`s marcados como parte
  de la cancha (ej. un campo `tipoCancha: seis | nueve` nullable en
  `Espacio`). Los alquileres son `Reserva`s (sin `eventoId`) con un precio
  guardado. Así eventos y alquileres comparten la misma tabla y un único
  chequeo de solapamiento. El chequeo de solapamiento, cuando el espacio es
  de cancha, considera también los espacios "hermanos" en conflicto
  (9 choca con todas; cada 6 choca con la 9 y consigo misma). Debe aplicarse
  en `crearReserva`, `crearEvento` y el alta de alquiler, dentro de la misma
  transacción `Serializable` que ya se usa.
- **Pagos:** modelo nuevo de pago de reserva (reserva, medio, monto, fecha,
  usuario), separado de `Pago` de comandas. El resumen de caja
  (`calcularResumenTurno`) suma estos pagos a efectivo/transferencia del
  turno con el mismo criterio de fecha que los pagos de comandas, y el cierre
  los muestra como "Canchas" por separado de "Cantina".
- **Registrar un pago requiere caja abierta**, igual que cobrar una comanda.
  Cargar la reserva en sí no la requiere.
- **Agenda de eventos:** los cuatro espacios de cancha **no** aparecen como
  columnas en la vista diaria de la agenda general (para no duplicar la
  grilla de canchas). Siguen disponibles en el formulario de evento. El
  calendario mensual de la agenda sigue contando todas las reservas.
- **Rango horario de la grilla:** configurable junto con los precios (hora
  de apertura y de cierre). Default 9 a 24. **La hora de cierre puede pasar
  de medianoche** (ej. 25 = 01:00, 26 = 02:00), como ya hace la agenda
  (`HORA_FIN = 25` en `AgendaDiaria.tsx`).
- **Turnos después de medianoche (decidido por el usuario):** pertenecen al
  **día anterior**, como continuación de esa noche. El turno 00–01 del
  viernes se ve y se carga desde la grilla del jueves. Esta regla de "día
  operativo" se escribe una sola vez y la usan la grilla, el alta de
  alquiler y la estadística de horarios más usados. La facturación mensual
  sigue contando por fecha de pago.
- **Permisos:** cualquier usuario logueado (cajero o admin) ve la grilla,
  carga alquileres, registra pagos y cancela. Configuración y estadísticas
  son solo admin.
- **Navegación:** grupo nuevo "Canchas" en `NAV_GROUPS` (ya previsto por un
  comentario ahí) con "Calendario" y, admin, "Configuración".
- **Tipo explícito de reserva:** `Reserva` lleva un campo explícito que
  distingue alquiler de cancha del resto (no se infiere de "sin
  `eventoId`"). Las reservas sueltas viejas (no-evento) que se migren a la 9
  **no** se convierten en alquileres: quedan como reservas comunes sin
  precio, se dibujan en la grilla como ocupación (igual que un evento,
  con su nombre) y no cuentan en las estadísticas de cancha. Desde ahora
  `ReservaModal` de la agenda general no ofrece los espacios de cancha: los
  alquileres se cargan solo desde la grilla de canchas.
- **Analíticas existentes:** las métricas actuales de la agenda
  (`getReservasPorDia`, `getOcupacionPorEspacio`, `getTasaCancelacion`)
  **excluyen los alquileres de cancha**, para que sigan significando lo
  mismo que hoy. Los alquileres tienen su propia sección de estadísticas.
- **Facturación mensual** = suma de pagos de reservas de cancha por fecha de
  pago (lo que entró a caja). "Horarios más usados" y "cancha más alquilada"
  cuentan alquileres no cancelados (no eventos), con la 9 como su propia
  categoría.

## Lo que queda para quien construye

- Forma exacta de los modelos/migración de Prisma y nombres.
- Diseño visual de los modales (seguir el estilo de `ReservaModal` /
  `EventoModal` y la paleta "Pizarra").
- Cómo se presentan las estadísticas (tabla vs gráfico) dentro de
  `/admin/analiticas` o una pestaña propia.
- Tests: seguir el patrón de `tests/agenda-*.test.ts`; los casos críticos
  son la regla 9 ↔ 6 (incluyendo evento vs alquiler) y la suma en caja.

## Referencias en el código

- `prisma/schema.prisma` — `Espacio`, `Reserva`, `Evento`, `Pago`,
  `CajaTurno`.
- `src/features/agenda/service.ts` — `crearReserva`, `crearEvento` (chequeo
  de solapamiento).
- `src/features/caja/service.ts` — `calcularResumenTurno`.
- `src/features/analytics/service.ts`.
- `src/features/shell/nav-groups.ts`.
- Boceto elegido: `.superpowers/brainstorm/205-1794500606/content/grilla-canchas.html`
  (opción A).
