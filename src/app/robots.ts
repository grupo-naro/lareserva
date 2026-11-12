import type { MetadataRoute } from "next"
import { generarRobots } from "@/features/landing/seo"

export default function robots(): MetadataRoute.Robots {
  return generarRobots(process.env.VERCEL_ENV)
}
