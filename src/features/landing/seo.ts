import type { MetadataRoute } from "next"
import { listPacksActivos } from "./service"
import { siteUrl } from "./negocio"

// Mismas rutas que reciben `X-Robots-Tag: noindex` en next.config.ts.
const RUTAS_INTERNAS = ["/admin", "/pos", "/comandas", "/agenda", "/canchas", "/login", "/cambiar-password", "/api"]

export async function generarSitemap(): Promise<MetadataRoute.Sitemap> {
  const packs = await listPacksActivos()
  const ultimoCambio = packs.reduce<Date | undefined>(
    (max, p) => (!max || p.updatedAt > max ? p.updatedAt : max),
    undefined
  )
  return [
    { url: `${siteUrl()}/`, lastModified: ultimoCambio, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl()}/reservar`, changeFrequency: "daily", priority: 0.9 },
    ...packs.map((p) => ({
      url: `${siteUrl()}/packs/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ]
}

// `entorno` es VERCEL_ENV: fuera de producción (previews) no se indexa nada.
export function generarRobots(entorno: string | undefined): MetadataRoute.Robots {
  if (entorno && entorno !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } }
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: RUTAS_INTERNAS },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
