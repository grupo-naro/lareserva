import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  experimental: {
    // Mientras la pestaña sigue abierta y se corta la conexión, las Server
    // Actions (ventas, movimientos de stock) quedan pendientes en vez de
    // fallar, y se reintentan solas contra el servidor real al volver la
    // red — sin cola propia que mantener.
    useOffline: true,
  },
};

export default withSerwist(nextConfig);
