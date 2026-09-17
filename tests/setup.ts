import { beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

export async function resetDb() {
  // Se completa con más deleteMany() a medida que se agregan tablas
  // en las próximas tasks (ver Task 2, Task 6, Task 10).
}

beforeEach(async () => {
  await resetDb()
})
