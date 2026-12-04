# Puesta en marcha del bot de WhatsApp (eventos)

Pasos en orden. El bot arranca **apagado y en modo prueba**: no le contesta a
nadie hasta que lo actives, y aun activo solo responde a los números de
prueba.

## 1. Base de datos (antes de desplegar)

Aplicar la migración `20261204120000_bot` a la base de producción (crea las
tablas del bot y los mensajes borrador):

```bash
pnpm prisma migrate deploy
```

Mismo procedimiento que en `docs/despliegue-landing.md`: correrlo desde la
carpeta del proyecto con dependencias instaladas, contra la base de `.env`.

## 2. Clave de la API del bot

1. Inventá una clave larga y aleatoria (por ejemplo, 40 caracteres).
2. En **Vercel → Settings → Environment Variables** (Production) agregá
   `BOT_API_KEY` con esa clave.
3. Desplegá (merge a `master` o Redeploy).
4. Verificá: `https://larevancha.gruponaro.com.ar/api/bot/conocimiento` sin
   clave tiene que responder **401** (si responde 503, falta la variable).

## 3. Credenciales en n8n

En n8n → **Credentials**, crear (las claves las cargás vos, no pasan por el
chat):

| Nombre sugerido | Tipo | Campos |
|---|---|---|
| La Revancha API | Header Auth | Name `x-api-key`, Value = la `BOT_API_KEY` |
| Evolution | Header Auth | Name `apikey`, Value = API key de Evolution |
| Gemini | Query Auth | Name `key`, Value = API key de Gemini |
| La Revancha Webhook | Header Auth | Name y valor que vas a configurar en el webhook de Evolution |

Asignarlas en el workflow **"La Revancha — Bot eventos"**:

- **La Revancha API** → nodos *Conocimiento* y *Decidir*.
- **Evolution** → *Evolution audio* y *Enviar Evolution* (y *Chats de
  Evolution* en el workflow de activación).
- **Gemini** → *Gemini transcribir*, *Gemini clasificar* y *Gemini redactar*.
- **La Revancha Webhook** → *Webhook Evolution*.

## 4. WhatsApp Business: apagar las respuestas automáticas

En el celular del complejo, **WhatsApp Business → Herramientas para la
empresa**: desactivar el **mensaje de bienvenida** y el **mensaje de
ausencia**. Esos mensajes salen "desde el celular", y el bot los tomaría
como si el encargado hubiera respondido a mano: se callaría con cada cliente
nuevo.

## 4b. Evolution: vincular el número

1. Crear en Evolution la instancia **`larevancha`**.
2. Escanear el QR desde el celular del complejo: **WhatsApp Business →
   Dispositivos vinculados → Vincular un dispositivo**. El celular sigue
   funcionando normal.
3. Configurar el webhook de la instancia hacia la URL de producción del nodo
   *Webhook Evolution* (path `wa-larevancha`), evento `MESSAGES_UPSERT`, con
   el header de la credencial "La Revancha Webhook".

## 5. Panel: cargar el contenido

En **Bot → WhatsApp**:

1. Reemplazar los mensajes de presentación marcados **"Borrador"** por los
   textos reales (uno por espacio), en el orden en que se mandan.
2. Revisar el mensaje de derivación y el de alquiler de cancha.
3. Configuración: **WhatsApp del encargado** (recibe los informes), **números
   de prueba** (el tuyo y los que vayan a probar), **números excluidos**
   (dueño, personal). Dejar **modo prueba** encendido y tildar **Bot activo**
   (el panel no deja activarlo sin el WhatsApp del encargado).

Contactos que WhatsApp identifica con un ID interno (`@lid`) en lugar del
número pueden no coincidir con las listas de prueba o excluidos. Si un número
de prueba no recibe respuesta, revisá en n8n el `numero` que llegó en el nodo
"Extraer" y agregá ese valor a la lista.

Revisá también **Web → Actividades**: el bot usa esas edades y reglas para
responder (por ejemplo, la edad mínima del hidrogel).

## 6. Probar

1. Activar el workflow **"La Revancha — Bot eventos"** en n8n.
2. Desde un número de prueba, escribir como cliente:
   - "Hola, quiero saber de los eventos" → llega el paquete de presentación.
   - "¿Desde qué edad es el hidrogel?" → **tiene que responder**. Si no
     responde, el bot confundió sus propios mensajes con el encargado:
     revisá en n8n la ejecución del mensaje del paquete (nodo "¿Escribió el
     encargado?") antes de seguir.
   - "¿Tenés para el primer finde de enero? Somos 15 de 12 años" → mensaje de
     derivación al cliente e informe al WhatsApp del encargado.
   - Escribir otra vez → el bot no responde (silencio tras derivar).
3. Revisar las ejecuciones en n8n si algo no llega.

## 7. Abrir a todos

1. Correr una vez el workflow **"La Revancha — Bot activación"**: deja
   callado al bot en los chats con actividad en los últimos 7 días, para que
   no se meta en conversaciones que el personal ya está atendiendo.
2. En el panel, **apagar el modo prueba**.

Para apagar el bot en cualquier momento: destildar **Bot activo** en el panel
(efecto inmediato).
