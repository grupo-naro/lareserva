import { createHash, timingSafeEqual } from "node:crypto"

export type ResultadoClave = "ok" | "sin-clave-configurada" | "invalida"

// n8n se autentica con el header x-api-key contra BOT_API_KEY. Se comparan
// hashes de largo fijo en tiempo constante para no filtrar la clave.
export function verificarClaveBot(req: Request): ResultadoClave {
  const esperada = process.env.BOT_API_KEY
  if (!esperada) return "sin-clave-configurada"
  const recibida = req.headers.get("x-api-key")
  if (!recibida) return "invalida"
  const a = createHash("sha256").update(recibida).digest()
  const b = createHash("sha256").update(esperada).digest()
  return timingSafeEqual(a, b) ? "ok" : "invalida"
}

// Respuesta de error para los handlers, o null si la clave es válida.
export function rechazarSinClave(req: Request): Response | null {
  const r = verificarClaveBot(req)
  if (r === "ok") return null
  if (r === "sin-clave-configurada") return Response.json({ error: "Bot no configurado" }, { status: 503 })
  return Response.json({ error: "No autorizado" }, { status: 401 })
}
