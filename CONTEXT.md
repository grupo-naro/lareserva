# La Reserva — Contexto del Proyecto

## Visión general

Sistema de gestión integral para un complejo multiespacio de eventos y deportes (quincho, pileta, zona gamer, paintball, cancha de fútbol). El proyecto completo abarca tres grandes módulos:

1. **Cantina & Control de Stock / POS** (Fase 1 — en desarrollo, ver abajo).
2. **Agenda unificada multi-espacio** — reservas, señas, bloqueos por espacio (futuro).
3. **Bot de WhatsApp + CRM/Inbox** — atención inicial, FAQs, derivación a humano, inbox unificado (futuro).

Las decisiones de Fase 1 (especialmente auth y modelo de usuarios) se toman pensando en que los módulos futuros las van a reutilizar, pero **no se implementa nada de Agenda ni WhatsApp en esta fase**.

## Fase 1: Módulo de Cantina & Control de Stock / POS

### Requerimientos operativos

- **Venta directa en barra:** interfaz táctil rápida para cobro instantáneo (bebidas, snacks, minutas).
- **Cuentas abiertas / comandas por evento:** comanda temporal vinculada a un cliente/espacio (ej. "Quincho 1", "Grupo Paintball") que acumula consumos durante el turno y se liquida al final.
- **Múltiples medios de pago:** efectivo, transferencia/Mercado Pago, o pagos mixtos (varios pagos sobre una misma comanda).
- **Catálogo de productos:** ABM con código de barras, nombre, categoría, costo, precio de venta, stock actual, stock mínimo.
- **Movimientos de stock:** entradas (compras/reposición) y ajustes manuales (mermas, roturas, consumo interno), con auditoría completa.
- **Alertas de stock crítico/bajo:** indicador visual comparando stock actual vs stock mínimo.
- **Control de caja diaria:** apertura con monto inicial, egresos rápidos, cierre con desglose automático por medio de pago vs. efectivo declarado.

### Decisiones de alcance (confirmadas con el usuario)

| Decisión | Elegido | Motivo |
|---|---|---|
| Conectividad | Cloud (Vercel + Neon Postgres), pero debe tolerar cortes de internet | El complejo depende de internet pero la venta no puede detenerse por un corte |
| Auth / identificación de cajeros | Sesión compartida por turno (no login individual por venta) | Simplicidad operativa; no se requiere trazabilidad por vendedor en Fase 1 |
| Impresión de tickets | No en Fase 1 | Se puede agregar después sin rediseñar el modelo de datos |
| Hardware | Tablet táctil **y** PC/notebook + lector de código de barras USB (HID) | Distintos puntos de venta usan distinto hardware |
| Cajas simultáneas | Una sola caja general para todo el complejo | No hay necesidad operativa de cajas paralelas todavía |

### Stack técnico

- **Next.js 16.3.5** (App Router) — ya instalado en este repo. Usar Server Actions (`'use server'`) para todas las mutaciones, componentes de servidor para lecturas, `useOptimistic`/`useTransition` para feedback instantáneo en el POS. Ver `node_modules/next/dist/docs/01-app/02-guides/interactive-apps.md` y `01-getting-started/07-mutating-data.md` para los patrones concretos de esta versión (Cache Components, `refresh()`, `updateTag`).
- **PostgreSQL en Neon** — ya provisionado por el usuario.
- **Prisma** como ORM — migraciones + `prisma.$transaction` para operaciones atómicas (venta + descuento de stock + impacto en caja en un solo commit).
- **Auth.js (NextAuth v5)** — credenciales (usuario/contraseña, hash), roles `admin` y `cajero`. Pensado para ser reutilizado por los módulos futuros.
- **Tailwind v4** — ya instalado. UI táctil grande, responsive para touch y para mouse/teclado + scanner.
- **Organización por features:** `features/productos`, `features/comandas`, `features/caja`, cada una con `queries.ts`, `actions.ts`, `components/`.

### Modelo de datos (núcleo)

"Venta directa" y "cuenta abierta" se modelan como una sola entidad `Comanda`: la venta directa es una comanda que se abre y se cobra en el mismo acto.

```
Usuario
  id, nombre, email, passwordHash, rol (admin | cajero)

Categoria
  id, nombre

Producto
  id, nombre, categoriaId, codigoBarras, costo, precioVenta,
  stockActual, stockMinimo, activo

MovimientoStock
  id, productoId, tipo (entrada | ajuste | venta), cantidad,
  motivo, usuarioId, fecha

Comanda
  id, tipo (mostrador | evento), estado (abierta | cobrada | anulada),
  referencia (texto libre: "Quincho 1", "Grupo Paintball"...),
  usuarioAperturaId, fechaApertura, fechaCierre

ComandaItem
  id, comandaId, productoId, cantidad, precioUnitario
  -> al insertarse genera un MovimientoStock tipo "venta"
     (el stock baja cuando el producto sale de la barra, no cuando se cobra)

Pago
  id, comandaId, medioPago (efectivo | transferencia), monto, fecha
  -> una comanda puede tener varios Pago; un pago mixto es simplemente
     más de un Pago (uno efectivo + uno transferencia) sobre la misma comanda,
     no un valor de medioPago propio

CajaTurno
  id, usuarioAperturaId, montoInicial, fechaApertura,
  usuarioCierreId, montoDeclarado, fechaCierre, estado (abierta | cerrada)

CajaMovimiento
  id, cajaTurnoId, tipo (egreso | ingreso_manual), monto, motivo,
  usuarioId, fecha
  -> los ingresos por venta en efectivo se calculan a partir de Pago,
     no se duplican acá
```

### Flujos principales

1. **Venta directa:** el cajero arma el pedido y confirma → se crea `Comanda` (tipo `mostrador`, estado `cobrada` directamente) + sus `ComandaItem` + `Pago`(s), en una transacción Prisma que también genera los `MovimientoStock`.
2. **Cuenta abierta:** se crea `Comanda` (estado `abierta`, `referencia` = espacio/cliente) → se agregan `ComandaItem` a lo largo del turno (cada uno descuenta stock al instante) → al cierre se registra(n) `Pago`(s) y la comanda pasa a `cobrada`.
3. **Stock:** alta de producto, reposición manual (`entrada`) y ajustes por merma/rotura (`ajuste`) generan `MovimientoStock` vía un formulario de administración; el stock crítico se calcula comparando `stockActual` vs `stockMinimo` y se muestra como alerta visual en catálogo y POS.
4. **Caja:** la apertura registra `montoInicial`; el cierre calcula el efectivo esperado (`montoInicial` + `Pago` en efectivo − `CajaMovimiento` tipo egreso) y lo compara contra `montoDeclarado`, mostrando la diferencia.

### Resiliencia offline (sub-fase 1b — después de que el POS core funcione online)

Un Service Worker cachea el shell de la app y el catálogo de productos. Las Server Actions que fallan por falta de red se encolan en IndexedDB y se reintentan automáticamente al reconectar. El servidor sigue siendo la única fuente de verdad; si una venta offline deja el stock en negativo, no se bloquea la venta — se marca para reconciliación manual. Esto es aceptable porque hay una sola caja activa (bajo riesgo de conflictos concurrentes).

### Testing

Tests de integración sobre las Server Actions críticas (venta directa, comanda con pago mixto, cierre de caja con diferencia) contra una base de datos de test real (Postgres), no mocks — para garantizar que las transacciones atómicas realmente lo son.

### Explícitamente fuera de alcance en Fase 1

Impresión de tickets, múltiples cajas simultáneas, login individual por cajero, agenda/reservas, bot de WhatsApp, CRM/inbox. El modelo de datos deja lugar para extenderlos (ej. `Comanda.tipo` ya distingue `evento` para engancharse a una futura reserva) sin forzar su implementación ahora.
