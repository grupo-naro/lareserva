import { spawnSync } from "node:child_process"
import { createSerwistRoute } from "@serwist/turbopack"

const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout ?? crypto.randomUUID()

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  additionalPrecacheEntries: [{ url: "/~offline", revision }],
  // Las fotos de la web pública no se precachean: cada visitante de la
  // landing bajaría varios MB que la app interna no necesita offline.
  globIgnores: ["public/fotos/**"],
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
})
