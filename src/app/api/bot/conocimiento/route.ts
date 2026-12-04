import { rechazarSinClave } from "@/features/bot/clave"
import { armarConocimiento } from "@/features/bot/conocimiento"

// n8n: mensajes prearmados, config del bot y datos de actividades/packs.
export async function GET(request: Request) {
  const rechazo = rechazarSinClave(request)
  if (rechazo) return rechazo
  return Response.json(await armarConocimiento())
}
