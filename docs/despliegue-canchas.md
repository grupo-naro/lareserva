# Despliegue: alquiler de canchas

Checklist para quien despliegue la rama de canchas a producción. Seguir los pasos en orden.

1. **Pre-chequeo (solo lectura) en la base real.**

   ```sql
   SELECT id, nombre, activo FROM "Espacio" WHERE lower(btrim(nombre)) IN ('fútbol','futbol');
   ```

   Tiene que devolver **exactamente una fila**: ese espacio pasa a ser "Cancha 9" y conserva sus reservas.
   - **Cero filas:** si la cancha existe con otro nombre, renombrarla a "Fútbol" antes de seguir. Si no, decidir a mano: la migración crea una "Cancha 9" nueva, sin reservas viejas.
   - **Más de una fila:** la migración aborta con un error (`Hay N espacios llamados "Fútbol"...`) y no cambia nada. Decidir cuál es la cancha y renombrar los otros espacios.

2. **Ensayo (recomendado).** Crear un branch o una copia de la base en Neon y correr ahí `prisma migrate deploy`. Revisar que existan "Cancha 9", 6A, 6B y 6C, y que las reservas viejas de Fútbol apunten a "Cancha 9".

3. **Migrar producción ANTES de desplegar el código.**

   ```sh
   DATABASE_URL="<url de producción>" pnpm prisma migrate deploy
   ```

   El código va después porque el código nuevo lee columnas y tablas que crea esta migración (por ejemplo `Reserva.tipo`). Desplegado antes, fallarían la agenda, las canchas y cualquier consulta de reservas hasta migrar.
   Si la migración falla, Prisma la marca como fallida. Corregir los datos, correr `prisma migrate resolve --rolled-back 20261112181931_canchas` y volver a migrar.

4. **Zona horaria.** Confirmar que el proyecto de Vercel tenga la variable de entorno `TZ=America/Argentina/Buenos_Aires`. Sin ella, la grilla, el botón "Hoy" y las estadísticas usan la hora del servidor (UTC) y se corren 3 horas.

5. **Desplegar** el código (merge y deploy en Vercel).

6. **Configurar.** Un admin entra a `/admin/canchas` y carga los precios de 6 y de 9, la seña sugerida y el horario de apertura y cierre. Hasta que se carguen los precios, `/canchas` muestra un aviso.
