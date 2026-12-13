// Rutas que se sirven sin login: la web pública (landing, packs y reserva de canchas), lo que
// leen los buscadores y las imágenes/íconos que esas páginas referencian.
// Todo lo demás sigue exigiendo sesión (ver `authorized` en auth.ts).
const EXACTAS = new Set(["/", "/packs", "/reservar", "/sitemap.xml", "/robots.txt", "/manifest.json"])
// /api/bot/ no pide sesión: lo llama n8n y cada ruta valida su x-api-key.
const PREFIJOS_CON_BARRA = ["/packs/", "/fotos/", "/api/bot/"]
const IMAGENES_METADATA = /^\/(opengraph-image|twitter-image|icon|apple-icon)(\.[a-z]+|-[\w-]+)?$/

export function esRutaPublica(pathname: string): boolean {
  if (EXACTAS.has(pathname)) return true
  if (PREFIJOS_CON_BARRA.some((p) => pathname.startsWith(p))) return true
  return IMAGENES_METADATA.test(pathname)
}
