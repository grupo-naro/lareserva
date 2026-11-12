# Despliegue de la landing pública

Pasos en orden para publicar la web pública (`/`, `/packs/...`) y el panel en `/admin`.

## 1. Migrar la base ANTES de desplegar

El build de producción genera la landing y las páginas de pack consultando
las tablas `Actividad` y `Pack`. Si la base todavía no tiene la migración
`20261112210000_landing`, **el build falla** ("table does not exist") y queda
publicada la versión anterior.

```bash
pnpm prisma migrate deploy
```

contra la base de producción (y contra la base que usen las previews de
Vercel, si es otra). La migración solo agrega tablas nuevas y crea las 7
actividades con textos genéricos: es segura para la versión que está corriendo.

## 2. Desplegar

Merge a `master` / redeploy en Vercel.

## 3. Cargar el contenido (dueño, desde el admin)

1. **Web → Actividades**: revisar la descripción de cada una y cargar la edad
   mínima y las reglas (por ejemplo, las del hidrogel y la pileta). Lo que
   quede vacío no se muestra en la web.
2. **Web → Packs → Nuevo pack**: crear los packs (nombre, actividades con
   horas, detalles, foto de portada) y dejarlos "Mostrar en la web".

## 4. Verificar

- Abrir `/` y un pack desde el celular y tocar "Consultar por WhatsApp".
- Compartir el link de `/` y de un pack por WhatsApp y ver que aparece la
  vista previa con foto.
- En Google Search Console (si está configurado), enviar
  `https://larevancha.gruponaro.com.ar/sitemap.xml`.

## Para el personal

La app instalada en el celular/tablet (PWA) ahora abre `/admin`. Si alguien
la tenía instalada de antes y se le abre la landing, que la desinstale y la
vuelva a instalar desde `/admin`.
