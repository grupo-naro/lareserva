import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

// La web pública y el sistema interno comparten dominio: las rutas internas
// nunca se indexan. Fuera de producción (previews de Vercel), nada se indexa.
const RUTAS_INTERNAS = [
  "/admin",
  "/pos",
  "/comandas",
  "/agenda",
  "/canchas",
  "/login",
  "/cambiar-password",
  "/api",
];
const NOINDEX = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  experimental: {
    // Mientras la pestaña sigue abierta y se corta la conexión, las Server
    // Actions (ventas, movimientos de stock) quedan pendientes en vez de
    // fallar, y se reintentan solas contra el servidor real al volver la
    // red — sin cola propia que mantener.
    useOffline: true,
  },
  async headers() {
    if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
      return [{ source: "/:path*", headers: NOINDEX }];
    }
    return RUTAS_INTERNAS.flatMap((ruta) => [
      { source: ruta, headers: NOINDEX },
      { source: `${ruta}/:path*`, headers: NOINDEX },
    ]);
  },
};

export default withSerwist(nextConfig);
