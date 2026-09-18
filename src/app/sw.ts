/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker"
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist"
import { NetworkFirst, Serwist } from "serwist"

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

declare const self: ServiceWorkerGlobalScope

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // POS y Cuentas Abiertas: red primero, pero si no hay conexión al
    // recargar, se sirve la última versión cacheada de la pantalla (el
    // último estado conocido, no datos en vivo) en vez de romper.
    {
      matcher({ request, url }) {
        return (
          request.destination === "document" &&
          (url.pathname === "/pos" ||
            url.pathname === "/comandas" ||
            url.pathname.startsWith("/comandas/"))
        )
      },
      handler: new NetworkFirst({ cacheName: "paginas-pos-comandas" }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document"
        },
      },
    ],
  },
})

serwist.addEventListeners()
