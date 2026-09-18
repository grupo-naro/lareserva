import { defineConfig } from "vitest/config"
import path from "path"

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.ts"],
    // Every test file shares one Postgres test database and truncates it in
    // beforeEach (tests/setup.ts). Vitest runs test FILES in parallel by
    // default, so concurrent files' truncation transactions collided against
    // real Postgres (deadlocks, FK-violation races) — only visible once this
    // ran against a live database. Force sequential file execution.
    fileParallelism: false,
    // These are integration tests doing real round-trips to a remote
    // Postgres (Neon). Vitest's 5000ms default is too tight for the
    // heavier tests (e.g. caja's cierre, which itself calls
    // crearVentaDirecta + registrarEgresoCaja + a Serializable
    // cerrarCaja transaction — several sequential network round-trips).
    testTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
