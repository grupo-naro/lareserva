# Reserva pública de canchas — diseño

## Para qué

Que cualquier persona pueda reservar una cancha por hora desde la web pública, dejando nombre y teléfono, sin pagar seña. Es un modelo base para mostrarle al cliente; la pasarela de pagos llega después y se enchufa en el último paso.

## Objetivos

- Página `/reservar`: elegir día → ver horarios libres por cancha (9, 6A, 6B, 6C) → nombre + teléfono → reserva confirmada al instante.
- Bloque "Reservá tu cancha" en la landing con botón a `/reservar` (y link en el header/menú si entra).
- La reserva entra a la grilla de Canchas del personal como alquiler "Sin seña", marcada **Web**.
- Precio de la hora visible (fijo, lo carga el dueño). Si el precio es 0, no se muestra.

## No objetivos

- Pasarela de pagos / seña online.
- Que el cliente cancele o modifique desde la web (lo hace el personal, como hoy).
- Avisos al encargado (WhatsApp/email) por reserva nueva.
- Reservar eventos o packs (siguen por WhatsApp).
- Habilitación de canchas por día/semana tipo (en pausa).

## Anti-objetivos

- Que una reserva web pise un evento o una reserva existente: tiene que pasar por la misma regla 9/6 y el mismo control de choques que `crearAlquiler`.
- Que un bot llene la grilla sin freno.

## Enfoques considerados

- **A. Página `/reservar` + bloque en la landing** — elegido. Home liviana, `/reservar` posiciona sola en Google, la pasarela entra en el paso 3 sin rehacer.
- B. Todo dentro de la landing — home pesada y dinámica en cada visita.
- C. Solicitud que aprueba el encargado — corta el spam pero no es "reservar el turno" y la demo pierde impacto.

## Diseño

**Datos.** `Reserva` suma `origen` (`interno` | `web`, default `interno`) y `usuarioCreacionId` pasa a opcional (las reservas web no tienen usuario del personal). Nada en `src` lee la relación `usuarioCreacion`, así que no rompe nada. Migración nueva.

**Disponibilidad.** Función de servicio `horariosLibres(fechaYMD)` en `src/features/canchas/`: usa `getConfigCanchas` (apertura/cierre) y las reservas confirmadas del día operativo; para cada cancha activa devuelve las horas en punto libres, aplicando la regla 9/6 (si la 9 está ocupada, las de 6 también, y viceversa). Excluye horas ya pasadas (zona horaria Argentina, usando `diaOperativoDe`). Días ofrecidos: hoy + 14.

**Reserva.** Server action pública `reservarCanchaWebAction`: valida con zod, normaliza teléfono con `normalizarNumeroAR` (del bot; obligatorio y válido), llama a `crearAlquiler` con `origen: "web"` y sin usuario. Errores de choque ("ya no está disponible") se muestran amables y recargan los horarios.

**Anti-spam.**
- Campo trampa oculto: si viene lleno, se responde "ok" sin crear nada.
- Tope de **2 reservas web futuras confirmadas por teléfono**; la tercera se rechaza con "Ya tenés 2 reservas, escribinos por WhatsApp".

**Pantallas** (estilo "Acción" de la landing, mobile primero):
```
/reservar
  [Hoy] [Sáb 14] [Dom 15] [Lun 16] ...      ← tira de días
  Cancha 9 · $XX/h   [18:00] [19:00] [22:00]
  Cancha 6A · $YY/h  [17:00] [18:00] ...
  ...
  → al tocar un horario: resumen + Nombre + Teléfono + [Reservar]
  → confirmación: "¡Listo! Cancha 6A, sáb 14 a las 19:00"
     + "La seña se coordina por WhatsApp" [Escribinos]
```

**Personal.** En la grilla de Canchas la reserva muestra una etiqueta "Web". Sin otros cambios.

**Rutas.** `/reservar` se suma a `rutas-publicas.ts` y al `sitemap.ts`, con metadata SEO propia. Página dinámica (consulta la base en cada visita).

## Queda a criterio del que construye

- Componentes y textos exactos, respetando la paleta y tipografías de la landing.
- Si el link a `/reservar` también va en el header además del bloque de la landing.
- Cómo refrescar la grilla del personal (`revalidatePath`).
