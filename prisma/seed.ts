import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@lareserva.local"
  const password = process.env.SEED_ADMIN_PASSWORD ?? "changeme123"
  const passwordHash = await bcrypt.hash(password, 10)

  await prisma.usuario.upsert({
    where: { email },
    update: {},
    create: {
      nombre: "Administrador",
      email,
      passwordHash,
      rol: "admin",
      debeCambiarPassword: true,
    },
  })

  console.log(`Usuario admin listo: ${email}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
