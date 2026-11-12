import type { MetadataRoute } from "next"
import { generarSitemap } from "@/features/landing/seo"

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return generarSitemap()
}
