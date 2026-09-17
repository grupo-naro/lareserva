# Módulo de Cantina & Control de Stock / POS — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir el núcleo online del módulo de Cantina & Stock (Fase 1a): base de datos, autenticación compartida por turno, catálogo de productos con stock, ventas directas y cuentas abiertas con pagos mixtos, y control de caja diaria — todo con interfaz POS táctil funcional.

**Architecture:** Next.js 16 App Router con Server Actions para toda mutación. Cada feature (`productos`, `stock`, `comandas`, `caja`) separa la lógica de negocio testeable (`service.ts`, sin `'use server'`, recibe `usuarioId` explícito) de los wrappers de Server Action (`actions.ts`, con `'use server'`, resuelven `usuarioId` desde la sesión vía `auth()` antes de delegar al service). Esto permite tests de integración directos contra Postgres sin necesidad de una sesión HTTP.

**Tech Stack:** Next.js 16.3.5, React 19, TypeScript, Prisma + PostgreSQL (Neon), Auth.js v5 (Credentials), Tailwind v4, Vitest (tests de integración contra una base de datos Postgres real), bcryptjs, dotenv-cli.

**Spec:** [CONTEXT.md](../../../CONTEXT.md) (raíz del proyecto)

## Global Constraints

- Next.js 16.3.5, App Router. Toda mutación va por Server Actions (`'use server'`), nunca por API routes manuales para lógica de negocio.
- PostgreSQL en Neon — la conexión de producción ya está provisionada por el usuario (`DATABASE_URL`).
- Prisma como ORM. Toda operación que combine escritura de negocio (venta, stock, caja) debe ir dentro de `prisma.$transaction`.
- Auth.js v5, roles `admin` y `cajero`. Sesión compartida por turno: no se re-loguea por cada venta, pero cada Server Action de escritura debe resolver el usuario desde `auth()`, nunca confiar en un `usuarioId` mandado por el cliente.
- Tailwind v4. La UI del POS debe funcionar bien tanto en pantalla táctil grande como con mouse/teclado + lector de código de barras USB (el lector emula teclado + Enter, no requiere integración especial).
- Una sola caja general para todo el complejo (no modelar múltiples cajas simultáneas).
- Sin impresión de tickets en esta fase.
- Los montos de dinero (costo, precio, pagos, caja) se guardan como **enteros en centavos** (`Int`), nunca `Float`/`Decimal`, para evitar errores de redondeo en cálculos financieros.
- Explícitamente fuera de esta plan: resiliencia offline (sub-fase 1b, plan separado posterior), impresión, multi-caja, login individual por venta, agenda, WhatsApp, CRM.

---

## Task 1: Setup del proyecto — Prisma + Neon + Vitest

**Files:**
- Modify: `package.json`
- Create: `prisma/schema.prisma`
- Create: `.env.example`
- Create: `.env` (no versionado — el usuario completa con sus URLs reales de Neon)
- Create: `.env.test` (no versionado)
- Create: `src/lib/prisma.ts`
- Create: `vitest.config.ts`
- Create: `tests/setup.ts`
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Produces: `prisma` (singleton `PrismaClient`) exportado desde `src/lib/prisma.ts`, usado por todas las tasks siguientes.

- [ ] **Step 1: Instalar dependencias**

```bash
pnpm add prisma @prisma/client next-auth@beta bcryptjs zod
pnpm add -D vitest dotenv-cli tsx @types/bcryptjs
```

- [ ] **Step 2: Inicializar Prisma**

```bash
pnpm exec prisma init --datasource-provider postgresql
```

Esto crea `prisma/schema.prisma` y `.env`. Reemplazar el contenido de `prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

- [ ] **Step 3: Configurar variables de entorno**

Crear `.env.example`:

```
DATABASE_URL="postgresql://user:password@host/db?sslmode=require"
NEXTAUTH_SECRET="genera-un-secreto-con-openssl-rand-base64-32"
```

En `.env` (producción/desarrollo local) completar `DATABASE_URL` con la connection string real de Neon del usuario y generar `NEXTAUTH_SECRET`.

En `.env.test` completar `DATABASE_URL` con una **segunda** base (o branch) de Neon dedicada a tests — nunca la misma que desarrollo/producción, porque los tests truncan todas las tablas. Añadir `NEXTAUTH_SECRET` también (puede ser cualquier valor fijo para tests).

Confirmar que `.gitignore` incluye `.env` y `.env.test` (create-next-app ya ignora `.env*` por defecto — verificar).

- [ ] **Step 4: Crear el cliente Prisma singleton**

```ts
// src/lib/prisma.ts
import { PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma
}
```

- [ ] **Step 5: Configurar Vitest**

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config"
import path from "path"

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
```

```ts
// tests/setup.ts
import { beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

export async function resetDb() {
  // Se completa con más deleteMany() a medida que se agregan tablas
  // en las próximas tasks (ver Task 2, Task 6, Task 10).
}

beforeEach(async () => {
  await resetDb()
})
```

- [ ] **Step 6: Agregar scripts de test al `package.json`**

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "test": "dotenv -e .env.test -- vitest run",
    "test:watch": "dotenv -e .env.test -- vitest",
    "db:migrate": "prisma migrate dev",
    "db:generate": "prisma generate"
  },
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  }
}
```

- [ ] **Step 7: Generar el cliente Prisma y correr el smoke test**

```bash
pnpm db:generate
```

```ts
// tests/smoke.test.ts
import { describe, it, expect } from "vitest"
import { prisma } from "@/lib/prisma"

describe("conexión a la base de datos de test", () => {
  it("responde a una query trivial", async () => {
    const result = await prisma.$queryRaw<{ ok: number }[]>`SELECT 1 as ok`
    expect(result[0].ok).toBe(1)
  })
})
```

```bash
pnpm test
```

Expected: PASS. Si falla con error de conexión, verificar que `.env.test` tiene una `DATABASE_URL` válida hacia una base Neon accesible.

- [ ] **Step 8: Commit**

```bash
git add package.json pnpm-lock.yaml prisma/schema.prisma .env.example src/lib/prisma.ts vitest.config.ts tests/setup.ts tests/smoke.test.ts .gitignore
git commit -m "chore: setup Prisma, Neon connection and Vitest test harness"
```

---

## Task 2: Esquema base — Usuario, Categoria, Producto, MovimientoStock

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `tests/setup.ts`
- Create: `prisma/seed.ts`
- Test: `tests/schema-base.test.ts`

**Interfaces:**
- Consumes: `prisma` de `src/lib/prisma.ts` (Task 1).
- Produces: modelos Prisma `Usuario`, `Categoria`, `Producto`, `MovimientoStock` y sus tipos generados (`Prisma.Usuario`, `Prisma.Producto`, etc.), usados por todas las tasks siguientes.

- [ ] **Step 1: Agregar los modelos al schema**

```prisma
// prisma/schema.prisma — agregar debajo del datasource/generator existente

enum Rol {
  admin
  cajero
}

model Usuario {
  id           String   @id @default(cuid())
  nombre       String
  email        String   @unique
  passwordHash String
  rol          Rol
  createdAt    DateTime @default(now())

  movimientosStock MovimientoStock[]
}

model Categoria {
  id        String     @id @default(cuid())
  nombre    String     @unique
  productos Producto[]
}

model Producto {
  id             String   @id @default(cuid())
  nombre         String
  categoriaId    String
  categoria      Categoria @relation(fields: [categoriaId], references: [id])
  codigoBarras   String?  @unique
  costoCentavos  Int
  precioCentavos Int
  stockActual    Int      @default(0)
  stockMinimo    Int      @default(0)
  activo         Boolean  @default(true)
  createdAt      DateTime @default(now())

  movimientosStock MovimientoStock[]
}

enum TipoMovimientoStock {
  entrada
  ajuste
  venta
}

model MovimientoStock {
  id         String              @id @default(cuid())
  productoId String
  producto   Producto            @relation(fields: [productoId], references: [id])
  tipo       TipoMovimientoStock
  cantidad   Int
  motivo     String?
  usuarioId  String
  usuario    Usuario             @relation(fields: [usuarioId], references: [id])
  fecha      DateTime            @default(now())
}
```

- [ ] **Step 2: Correr la migración**

```bash
pnpm exec prisma migrate dev --name base_schema
```

Expected: crea `prisma/migrations/<timestamp>_base_schema/` y aplica los cambios en la base de desarrollo (`DATABASE_URL`). Repetir contra la base de test: `dotenv -e .env.test -- pnpm exec prisma migrate deploy`.

- [ ] **Step 3: Actualizar `tests/setup.ts` con el truncado de las nuevas tablas**

```ts
// tests/setup.ts
import { beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

export async function resetDb() {
  await prisma.$transaction([
    prisma.movimientoStock.deleteMany(),
    prisma.producto.deleteMany(),
    prisma.categoria.deleteMany(),
    prisma.usuario.deleteMany(),
  ])
}

beforeEach(async () => {
  await resetDb()
})
```

- [ ] **Step 4: Escribir el test de constraints (falla primero porque las tablas recién se crean en este mismo task — correr después de la migración)**

```ts
// tests/schema-base.test.ts
import { describe, it, expect } from "vitest"
import { prisma } from "@/lib/prisma"

describe("esquema base", () => {
  it("crea un usuario con rol válido", async () => {
    const usuario = await prisma.usuario.create({
      data: {
        nombre: "Admin",
        email: "admin@lareserva.test",
        passwordHash: "hash",
        rol: "admin",
      },
    })
    expect(usuario.rol).toBe("admin")
  })

  it("rechaza email duplicado", async () => {
    await prisma.usuario.create({
      data: { nombre: "A", email: "dup@test.com", passwordHash: "x", rol: "cajero" },
    })
    await expect(
      prisma.usuario.create({
        data: { nombre: "B", email: "dup@test.com", passwordHash: "y", rol: "cajero" },
      })
    ).rejects.toThrow()
  })

  it("crea un producto con stock y lo asocia a una categoría", async () => {
    const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
    const producto = await prisma.producto.create({
      data: {
        nombre: "Cerveza 1L",
        categoriaId: categoria.id,
        costoCentavos: 80000,
        precioCentavos: 150000,
        stockActual: 24,
        stockMinimo: 6,
      },
    })
    expect(producto.stockActual).toBe(24)
  })

  it("registra un movimiento de stock ligado a producto y usuario", async () => {
    const usuario = await prisma.usuario.create({
      data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
    })
    const categoria = await prisma.categoria.create({ data: { nombre: "Snacks" } })
    const producto = await prisma.producto.create({
      data: {
        nombre: "Papas fritas",
        categoriaId: categoria.id,
        costoCentavos: 50000,
        precioCentavos: 90000,
      },
    })
    const movimiento = await prisma.movimientoStock.create({
      data: {
        productoId: producto.id,
        usuarioId: usuario.id,
        tipo: "entrada",
        cantidad: 10,
        motivo: "Reposición inicial",
      },
    })
    expect(movimiento.tipo).toBe("entrada")
  })
})
```

- [ ] **Step 5: Correr los tests**

```bash
pnpm test tests/schema-base.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 6: Crear el seed de usuario admin inicial**

```ts
// prisma/seed.ts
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
```

```bash
pnpm exec prisma db seed
```

Expected: imprime "Usuario admin listo: admin@lareserva.local" (o el email que se haya definido en `SEED_ADMIN_EMAIL`).

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma prisma/migrations prisma/seed.ts tests/setup.ts tests/schema-base.test.ts package.json
git commit -m "feat: base schema (Usuario, Categoria, Producto, MovimientoStock) with seed"
```

---

## Task 3: Autenticación (Auth.js) y protección de rutas

**Files:**
- Create: `src/features/auth/auth.ts`
- Create: `src/app/api/auth/[...nextauth]/route.ts`
- Create: `src/proxy.ts`
- Create: `src/app/login/page.tsx`
- Create: `src/app/login/actions.ts`
- Create: `src/types/next-auth.d.ts`

**Interfaces:**
- Consumes: `prisma` (Task 1), modelo `Usuario` (Task 2).
- Produces: `auth()`, `signIn()`, `signOut()` exportados desde `src/features/auth/auth.ts`. `auth()` devuelve `{ user: { id: string; name: string; email: string; rol: "admin" | "cajero" } } | null` — usado por todos los `actions.ts` de las próximas tasks para resolver el usuario actual.

- [ ] **Step 1: Declarar los campos custom de sesión**

```ts
// src/types/next-auth.d.ts
import { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      rol: "admin" | "cajero"
    } & DefaultSession["user"]
  }
  interface User {
    id: string
    rol: "admin" | "cajero"
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    rol: "admin" | "cajero"
  }
}

// next-auth@5 beta's "next-auth/jwt" only re-exports JWT from "@auth/core/jwt"
// via `export *` — it doesn't declare it locally, and TS module augmentation
// merges with the module that *originally* declares an interface, not one
// that merely re-exports it. NextAuthConfig's callback types (`token: JWT` in
// jwt/session) are typed against "@auth/core/jwt" directly, so augmenting
// "next-auth/jwt" alone leaves token.id/token.rol typed `unknown` inside
// auth.ts's callbacks. Add "@auth/core" as an explicit devDependency (so
// pnpm hoists it and this specifier resolves) and this second block:
declare module "@auth/core/jwt" {
  interface JWT {
    id: string
    rol: "admin" | "cajero"
  }
}
```

- [ ] **Step 2: Configurar Auth.js con Credentials**

```ts
// src/features/auth/auth.ts
import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = credentials?.email as string | undefined
        const password = credentials?.password as string | undefined
        if (!email || !password) return null

        const usuario = await prisma.usuario.findUnique({ where: { email } })
        if (!usuario) return null

        const valido = await bcrypt.compare(password, usuario.passwordHash)
        if (!valido) return null

        return {
          id: usuario.id,
          name: usuario.nombre,
          email: usuario.email,
          rol: usuario.rol,
        }
      },
    }),
  ],
  callbacks: {
    // Without this, `auth` used as the proxy (src/proxy.ts, Step 4) defaults
    // `authorized` to `true` for every request and never redirects
    // unauthenticated users to /login — `authorized` only comes from this
    // callback (see next-auth's handleAuth() source), otherwise it stays
    // `true`. Required for route protection, this task's stated purpose.
    authorized({ auth }) {
      return !!auth?.user
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.rol = user.rol
      }
      return token
    },
    session({ session, token }) {
      session.user.id = token.id
      session.user.rol = token.rol
      return session
    },
  },
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
})
```

- [ ] **Step 3: Exponer el route handler**

```ts
// src/app/api/auth/[...nextauth]/route.ts
import { handlers } from "@/features/auth/auth"

export const { GET, POST } = handlers
```

- [ ] **Step 4: Proteger rutas con proxy**

> **Nota:** Next.js 16 renombró la convención `middleware.ts` a `proxy.ts` (`middleware` queda deprecado). Ver `node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md`, sección "`middleware` to `proxy`".

```ts
// src/proxy.ts
export { auth as proxy } from "@/features/auth/auth"

export const config = {
  matcher: ["/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)"],
}
```

- [ ] **Step 5: Server Action de login**

```ts
// src/app/login/actions.ts
"use server"

import { signIn } from "@/features/auth/auth"
import { AuthError } from "next-auth"

export async function loginAction(
  _prevState: { error?: string } | undefined,
  formData: FormData
) {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/pos",
    })
    return {}
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Email o contraseña incorrectos" }
    }
    throw error
  }
}
```

- [ ] **Step 6: Página de login**

```tsx
// src/app/login/page.tsx
"use client"

import { useActionState } from "react"
import { loginAction } from "./actions"

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, {})

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100">
      <form
        action={formAction}
        className="w-full max-w-sm rounded-lg bg-white p-8 shadow"
      >
        <h1 className="mb-6 text-xl font-semibold">La Reserva — Ingreso</h1>
        <label className="mb-1 block text-sm font-medium">Email</label>
        <input
          name="email"
          type="email"
          required
          className="mb-4 w-full rounded border px-3 py-2"
        />
        <label className="mb-1 block text-sm font-medium">Contraseña</label>
        <input
          name="password"
          type="password"
          required
          className="mb-4 w-full rounded border px-3 py-2"
        />
        {state?.error && (
          <p className="mb-4 text-sm text-red-600">{state.error}</p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded bg-neutral-900 py-2 text-white disabled:opacity-50"
        >
          {pending ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
    </div>
  )
}
```

- [ ] **Step 7: Verificación manual**

```bash
pnpm dev
```

Abrir `http://localhost:3000/` — debe redirigir a `/login` (por el proxy, sin sesión). Loguearse con el email/password del seed (Task 2, Step 6) y confirmar que redirige a `/pos` (la ruta todavía no existe — es esperable un 404 hasta la Task 12; confirmar solo que el login no tira error y la sesión se crea).

- [ ] **Step 8: Commit**

```bash
git add src/features/auth src/app/api/auth src/app/login src/proxy.ts src/types/next-auth.d.ts
git commit -m "feat: Auth.js credentials login with route protection"
```

---

## Task 4: Catálogo de productos — service y Server Actions

**Files:**
- Create: `src/features/productos/service.ts`
- Create: `src/features/productos/actions.ts`
- Test: `tests/productos.test.ts`

**Interfaces:**
- Consumes: `prisma` (Task 1), `auth()` (Task 3), modelos `Producto`/`Categoria` (Task 2).
- Produces: `listProductos()`, `listProductosStockBajo()`, `crearProducto(input)`, `actualizarProducto(id, input)` desde `service.ts` — usados por la UI de admin (Task 14) y por `stock/service.ts` (Task 5).

- [ ] **Step 1: Escribir los tests (fallan porque `service.ts` no existe todavía)**

```ts
// tests/productos.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  crearProducto,
  actualizarProducto,
  listProductos,
  listProductosStockBajo,
} from "@/features/productos/service"

let categoriaId: string

beforeEach(async () => {
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  categoriaId = categoria.id
})

describe("productos/service", () => {
  it("crea un producto", async () => {
    const producto = await crearProducto({
      nombre: "Agua 500ml",
      categoriaId,
      costoCentavos: 30000,
      precioCentavos: 60000,
      stockActual: 20,
      stockMinimo: 5,
    })
    expect(producto.id).toBeDefined()
    expect(producto.precioCentavos).toBe(60000)
  })

  it("lista solo productos activos por defecto", async () => {
    await crearProducto({
      nombre: "Activo",
      categoriaId,
      costoCentavos: 1000,
      precioCentavos: 2000,
    })
    const inactivo = await crearProducto({
      nombre: "Inactivo",
      categoriaId,
      costoCentavos: 1000,
      precioCentavos: 2000,
    })
    await actualizarProducto(inactivo.id, { activo: false })

    const productos = await listProductos()
    expect(productos.map((p) => p.nombre)).toEqual(["Activo"])
  })

  it("actualiza precio y stock mínimo", async () => {
    const producto = await crearProducto({
      nombre: "Gaseosa",
      categoriaId,
      costoCentavos: 40000,
      precioCentavos: 80000,
    })
    const actualizado = await actualizarProducto(producto.id, {
      precioCentavos: 90000,
      stockMinimo: 10,
    })
    expect(actualizado.precioCentavos).toBe(90000)
    expect(actualizado.stockMinimo).toBe(10)
  })

  it("lista productos con stock por debajo del mínimo", async () => {
    await crearProducto({
      nombre: "Bajo stock",
      categoriaId,
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 2,
      stockMinimo: 5,
    })
    await crearProducto({
      nombre: "Stock ok",
      categoriaId,
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 20,
      stockMinimo: 5,
    })

    const bajoStock = await listProductosStockBajo()
    expect(bajoStock.map((p) => p.nombre)).toEqual(["Bajo stock"])
  })
})
```

- [ ] **Step 2: Correr los tests y verificar que fallan**

```bash
pnpm test tests/productos.test.ts
```

Expected: FAIL con "Cannot find module '@/features/productos/service'".

- [ ] **Step 3: Implementar el service**

```ts
// src/features/productos/service.ts
import { prisma } from "@/lib/prisma"

export interface CrearProductoInput {
  nombre: string
  categoriaId: string
  codigoBarras?: string
  costoCentavos: number
  precioCentavos: number
  stockActual?: number
  stockMinimo?: number
}

export interface ActualizarProductoInput {
  nombre?: string
  categoriaId?: string
  codigoBarras?: string
  costoCentavos?: number
  precioCentavos?: number
  stockMinimo?: number
  activo?: boolean
}

export function crearProducto(input: CrearProductoInput) {
  return prisma.producto.create({
    data: {
      nombre: input.nombre,
      categoriaId: input.categoriaId,
      codigoBarras: input.codigoBarras,
      costoCentavos: input.costoCentavos,
      precioCentavos: input.precioCentavos,
      stockActual: input.stockActual ?? 0,
      stockMinimo: input.stockMinimo ?? 0,
    },
  })
}

export function actualizarProducto(id: string, input: ActualizarProductoInput) {
  return prisma.producto.update({ where: { id }, data: input })
}

export function listProductos() {
  return prisma.producto.findMany({
    where: { activo: true },
    orderBy: { nombre: "asc" },
  })
}

export async function listProductosStockBajo() {
  const productos = await prisma.producto.findMany({
    where: { activo: true },
    orderBy: { nombre: "asc" },
  })
  return productos.filter((p) => p.stockActual < p.stockMinimo)
}
```

- [ ] **Step 4: Correr los tests de nuevo**

```bash
pnpm test tests/productos.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Server Actions (solo rol admin)**

```ts
// src/features/productos/actions.ts
"use server"

import { auth } from "@/features/auth/auth"
import {
  crearProducto,
  actualizarProducto,
  type CrearProductoInput,
  type ActualizarProductoInput,
} from "./service"

async function requireAdmin() {
  const session = await auth()
  if (!session?.user || session.user.rol !== "admin") {
    throw new Error("No autorizado")
  }
  return session.user
}

export async function crearProductoAction(input: CrearProductoInput) {
  await requireAdmin()
  return crearProducto(input)
}

export async function actualizarProductoAction(
  id: string,
  input: ActualizarProductoInput
) {
  await requireAdmin()
  return actualizarProducto(id, input)
}
```

- [ ] **Step 6: Commit**

```bash
git add src/features/productos tests/productos.test.ts
git commit -m "feat: productos service and admin-only Server Actions"
```

---

## Task 5: Movimientos de stock — entrada y ajuste

**Files:**
- Create: `src/features/stock/service.ts`
- Create: `src/features/stock/actions.ts`
- Test: `tests/stock.test.ts`

**Interfaces:**
- Consumes: `prisma` (Task 1), `auth()` (Task 3), `Producto`/`MovimientoStock` (Task 2).
- Produces: `registrarEntradaStock(input)`, `registrarAjusteStock(input)` — usados por `comandas/service.ts` (Task 8, para descontar stock por venta) y la UI de admin (Task 14).

- [ ] **Step 1: Escribir los tests**

```ts
// tests/stock.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { registrarEntradaStock, registrarAjusteStock } from "@/features/stock/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Snacks" } })
  const producto = await prisma.producto.create({
    data: {
      nombre: "Papas",
      categoriaId: categoria.id,
      costoCentavos: 1000,
      precioCentavos: 2000,
      stockActual: 10,
      stockMinimo: 5,
    },
  })
  productoId = producto.id
})

describe("stock/service", () => {
  it("una entrada suma al stock actual y crea el movimiento", async () => {
    const producto = await registrarEntradaStock({
      productoId,
      cantidad: 15,
      motivo: "Compra proveedor",
      usuarioId,
    })
    expect(producto.stockActual).toBe(25)

    const movimientos = await prisma.movimientoStock.findMany({ where: { productoId } })
    expect(movimientos).toHaveLength(1)
    expect(movimientos[0].tipo).toBe("entrada")
    expect(movimientos[0].cantidad).toBe(15)
  })

  it("un ajuste negativo (merma) resta del stock actual", async () => {
    const producto = await registrarAjusteStock({
      productoId,
      cantidad: -3,
      motivo: "Rotura",
      usuarioId,
    })
    expect(producto.stockActual).toBe(7)

    const movimientos = await prisma.movimientoStock.findMany({ where: { productoId } })
    expect(movimientos[0].tipo).toBe("ajuste")
    expect(movimientos[0].cantidad).toBe(-3)
  })

  it("rechaza una entrada con cantidad no positiva", async () => {
    await expect(
      registrarEntradaStock({ productoId, cantidad: 0, motivo: "x", usuarioId })
    ).rejects.toThrow()
  })

  it("rechaza un ajuste sin motivo", async () => {
    await expect(
      registrarAjusteStock({ productoId, cantidad: -1, motivo: "", usuarioId })
    ).rejects.toThrow()
  })
})
```

- [ ] **Step 2: Correr y verificar que falla**

```bash
pnpm test tests/stock.test.ts
```

Expected: FAIL — módulo inexistente.

- [ ] **Step 3: Implementar el service**

```ts
// src/features/stock/service.ts
import { prisma } from "@/lib/prisma"

interface EntradaStockInput {
  productoId: string
  cantidad: number
  motivo?: string
  usuarioId: string
}

interface AjusteStockInput {
  productoId: string
  cantidad: number
  motivo: string
  usuarioId: string
}

export async function registrarEntradaStock(input: EntradaStockInput) {
  if (input.cantidad <= 0) {
    throw new Error("La cantidad de una entrada debe ser positiva")
  }

  return prisma.$transaction(async (tx) => {
    await tx.movimientoStock.create({
      data: {
        productoId: input.productoId,
        usuarioId: input.usuarioId,
        tipo: "entrada",
        cantidad: input.cantidad,
        motivo: input.motivo,
      },
    })
    return tx.producto.update({
      where: { id: input.productoId },
      data: { stockActual: { increment: input.cantidad } },
    })
  })
}

export async function registrarAjusteStock(input: AjusteStockInput) {
  if (input.cantidad === 0) {
    throw new Error("La cantidad de un ajuste no puede ser cero")
  }
  if (!input.motivo.trim()) {
    throw new Error("Todo ajuste de stock requiere un motivo")
  }

  return prisma.$transaction(async (tx) => {
    await tx.movimientoStock.create({
      data: {
        productoId: input.productoId,
        usuarioId: input.usuarioId,
        tipo: "ajuste",
        cantidad: input.cantidad,
        motivo: input.motivo,
      },
    })
    return tx.producto.update({
      where: { id: input.productoId },
      data: { stockActual: { increment: input.cantidad } },
    })
  })
}
```

- [ ] **Step 4: Correr los tests de nuevo**

```bash
pnpm test tests/stock.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Server Actions**

```ts
// src/features/stock/actions.ts
"use server"

import { auth } from "@/features/auth/auth"
import { registrarEntradaStock, registrarAjusteStock } from "./service"

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

export async function registrarEntradaStockAction(input: {
  productoId: string
  cantidad: number
  motivo?: string
}) {
  const usuario = await requireUsuario()
  return registrarEntradaStock({ ...input, usuarioId: usuario.id })
}

export async function registrarAjusteStockAction(input: {
  productoId: string
  cantidad: number
  motivo: string
}) {
  const usuario = await requireUsuario()
  return registrarAjusteStock({ ...input, usuarioId: usuario.id })
}
```

- [ ] **Step 6: Commit**

```bash
git add src/features/stock tests/stock.test.ts
git commit -m "feat: stock entrada/ajuste service with transactional stock updates"
```

---

## Task 6: Esquema de comandas — Comanda, ComandaItem, Pago

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `tests/setup.ts`
- Test: `tests/schema-comandas.test.ts`

**Interfaces:**
- Consumes: `Usuario`, `Producto` (Task 2).
- Produces: modelos `Comanda`, `ComandaItem`, `Pago` usados por `comandas/service.ts` (Tasks 7-9).

- [ ] **Step 1: Agregar los modelos**

```prisma
// prisma/schema.prisma — agregar al final

enum TipoComanda {
  mostrador
  evento
}

enum EstadoComanda {
  abierta
  cobrada
  anulada
}

model Comanda {
  id                String        @id @default(cuid())
  tipo              TipoComanda
  estado            EstadoComanda @default(abierta)
  referencia        String?
  usuarioAperturaId String
  usuarioApertura   Usuario       @relation(fields: [usuarioAperturaId], references: [id])
  fechaApertura     DateTime      @default(now())
  fechaCierre       DateTime?

  items ComandaItem[]
  pagos Pago[]
}

model ComandaItem {
  id                     String   @id @default(cuid())
  comandaId              String
  comanda                Comanda  @relation(fields: [comandaId], references: [id])
  productoId             String
  producto               Producto @relation(fields: [productoId], references: [id])
  cantidad               Int
  precioUnitarioCentavos Int
  fecha                  DateTime @default(now())
}

enum MedioPago {
  efectivo
  transferencia
}

model Pago {
  id            String    @id @default(cuid())
  comandaId     String
  comanda       Comanda   @relation(fields: [comandaId], references: [id])
  medioPago     MedioPago
  montoCentavos Int
  fecha         DateTime  @default(now())
}
```

También agregar las relaciones inversas que faltan en los modelos existentes:

```prisma
// en model Usuario, agregar:
  comandasAbiertas Comanda[]

// en model Producto, agregar:
  comandaItems ComandaItem[]
```

- [ ] **Step 2: Migrar**

```bash
pnpm exec prisma migrate dev --name comandas_schema
dotenv -e .env.test -- pnpm exec prisma migrate deploy
```

- [ ] **Step 3: Actualizar `tests/setup.ts`**

```ts
// tests/setup.ts
import { beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

export async function resetDb() {
  await prisma.$transaction([
    prisma.pago.deleteMany(),
    prisma.comandaItem.deleteMany(),
    prisma.comanda.deleteMany(),
    prisma.movimientoStock.deleteMany(),
    prisma.producto.deleteMany(),
    prisma.categoria.deleteMany(),
    prisma.usuario.deleteMany(),
  ])
}

beforeEach(async () => {
  await resetDb()
})
```

- [ ] **Step 4: Test de constraints**

```ts
// tests/schema-comandas.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: { nombre: "Cerveza", categoriaId: categoria.id, costoCentavos: 1000, precioCentavos: 2000 },
  })
  productoId = producto.id
})

describe("esquema de comandas", () => {
  it("crea una comanda abierta de tipo evento con referencia libre", async () => {
    const comanda = await prisma.comanda.create({
      data: { tipo: "evento", referencia: "Quincho 1", usuarioAperturaId: usuarioId },
    })
    expect(comanda.estado).toBe("abierta")
    expect(comanda.referencia).toBe("Quincho 1")
  })

  it("agrega items a una comanda", async () => {
    const comanda = await prisma.comanda.create({
      data: { tipo: "mostrador", usuarioAperturaId: usuarioId },
    })
    const item = await prisma.comandaItem.create({
      data: { comandaId: comanda.id, productoId, cantidad: 2, precioUnitarioCentavos: 2000 },
    })
    expect(item.cantidad).toBe(2)
  })

  it("permite múltiples pagos sobre la misma comanda (pago mixto)", async () => {
    const comanda = await prisma.comanda.create({
      data: { tipo: "evento", usuarioAperturaId: usuarioId },
    })
    await prisma.pago.create({
      data: { comandaId: comanda.id, medioPago: "efectivo", montoCentavos: 100000 },
    })
    await prisma.pago.create({
      data: { comandaId: comanda.id, medioPago: "transferencia", montoCentavos: 50000 },
    })
    const pagos = await prisma.pago.findMany({ where: { comandaId: comanda.id } })
    expect(pagos).toHaveLength(2)
  })
})
```

- [ ] **Step 5: Correr los tests**

```bash
pnpm test tests/schema-comandas.test.ts
```

Expected: 3 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma prisma/migrations tests/setup.ts tests/schema-comandas.test.ts
git commit -m "feat: comandas schema (Comanda, ComandaItem, Pago)"
```

---

## Task 7: Venta directa

**Files:**
- Create: `src/features/comandas/service.ts`
- Test: `tests/comandas-venta-directa.test.ts`

**Interfaces:**
- Consumes: `prisma`, modelos `Comanda`/`ComandaItem`/`Pago`/`Producto` (Task 6), `MovimientoStock` (Task 2).
- Produces: `crearVentaDirecta(input)` en `comandas/service.ts` — primera función de este archivo; Tasks 8-9 agregan más funciones al mismo archivo.

- [ ] **Step 1: Escribir el test**

```ts
// tests/comandas-venta-directa.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { crearVentaDirecta } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: {
      nombre: "Cerveza",
      categoriaId: categoria.id,
      costoCentavos: 80000,
      precioCentavos: 150000,
      stockActual: 10,
    },
  })
  productoId = producto.id
})

describe("crearVentaDirecta", () => {
  it("crea la comanda cobrada, sus items, el pago y descuenta stock", async () => {
    const comanda = await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 2 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 300000 }],
    })

    expect(comanda.estado).toBe("cobrada")
    expect(comanda.tipo).toBe("mostrador")

    const items = await prisma.comandaItem.findMany({ where: { comandaId: comanda.id } })
    expect(items).toHaveLength(1)
    expect(items[0].cantidad).toBe(2)
    expect(items[0].precioUnitarioCentavos).toBe(150000)

    const producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(8)

    const movimientos = await prisma.movimientoStock.findMany({ where: { productoId } })
    expect(movimientos).toHaveLength(1)
    expect(movimientos[0].tipo).toBe("venta")
    expect(movimientos[0].cantidad).toBe(-2)
  })

  it("soporta pago mixto (efectivo + transferencia)", async () => {
    const comanda = await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 1 }],
      pagos: [
        { medioPago: "efectivo", montoCentavos: 100000 },
        { medioPago: "transferencia", montoCentavos: 50000 },
      ],
    })
    const pagos = await prisma.pago.findMany({ where: { comandaId: comanda.id } })
    expect(pagos).toHaveLength(2)
  })

  it("rechaza la venta si no hay stock suficiente", async () => {
    await expect(
      crearVentaDirecta({
        usuarioId,
        items: [{ productoId, cantidad: 999 }],
        pagos: [{ medioPago: "efectivo", montoCentavos: 100 }],
      })
    ).rejects.toThrow(/stock/i)

    const producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(10) // no se modificó nada
  })

  it("rechaza la venta si la suma de pagos no cubre el total", async () => {
    await expect(
      crearVentaDirecta({
        usuarioId,
        items: [{ productoId, cantidad: 1 }],
        pagos: [{ medioPago: "efectivo", montoCentavos: 1 }],
      })
    ).rejects.toThrow(/pago/i)
  })
})
```

- [ ] **Step 2: Correr y verificar que falla**

```bash
pnpm test tests/comandas-venta-directa.test.ts
```

Expected: FAIL — módulo inexistente.

- [ ] **Step 3: Implementar `crearVentaDirecta`**

```ts
// src/features/comandas/service.ts
import { prisma } from "@/lib/prisma"
import type { MedioPago } from "@prisma/client"

interface ItemInput {
  productoId: string
  cantidad: number
}

interface PagoInput {
  medioPago: MedioPago
  montoCentavos: number
}

interface CrearVentaDirectaInput {
  usuarioId: string
  items: ItemInput[]
  pagos: PagoInput[]
}

export async function crearVentaDirecta(input: CrearVentaDirectaInput) {
  if (input.items.length === 0) {
    throw new Error("La venta necesita al menos un item")
  }

  return prisma.$transaction(async (tx) => {
    const productos = await tx.producto.findMany({
      where: { id: { in: input.items.map((i) => i.productoId) } },
    })
    const productoPorId = new Map(productos.map((p) => [p.id, p]))

    // Agrupar por productoId antes de chequear stock: si el mismo producto
    // aparece en más de un item (ej. dos líneas separadas del mismo carrito),
    // el chequeo debe validar la cantidad TOTAL pedida contra el stock, no
    // cada item por separado contra el mismo stockActual sin descontar —
    // de lo contrario dos items del mismo producto podrían pasar el chequeo
    // individualmente y sobrevender.
    const cantidadPorProducto = new Map<string, number>()
    for (const item of input.items) {
      cantidadPorProducto.set(
        item.productoId,
        (cantidadPorProducto.get(item.productoId) ?? 0) + item.cantidad
      )
    }

    let totalCentavos = 0
    for (const item of input.items) {
      const producto = productoPorId.get(item.productoId)
      if (!producto) throw new Error(`Producto ${item.productoId} no existe`)
      const cantidadTotalPedida = cantidadPorProducto.get(item.productoId)!
      if (producto.stockActual < cantidadTotalPedida) {
        throw new Error(`Stock insuficiente para ${producto.nombre}`)
      }
      totalCentavos += producto.precioCentavos * item.cantidad
    }

    const totalPagado = input.pagos.reduce((acc, p) => acc + p.montoCentavos, 0)
    if (totalPagado < totalCentavos) {
      throw new Error("El pago no cubre el total de la venta")
    }

    const comanda = await tx.comanda.create({
      data: {
        tipo: "mostrador",
        estado: "cobrada",
        usuarioAperturaId: input.usuarioId,
        fechaCierre: new Date(),
      },
    })

    for (const item of input.items) {
      const producto = productoPorId.get(item.productoId)!
      await tx.comandaItem.create({
        data: {
          comandaId: comanda.id,
          productoId: item.productoId,
          cantidad: item.cantidad,
          precioUnitarioCentavos: producto.precioCentavos,
        },
      })
      await tx.movimientoStock.create({
        data: {
          productoId: item.productoId,
          usuarioId: input.usuarioId,
          tipo: "venta",
          cantidad: -item.cantidad,
          motivo: `Venta directa ${comanda.id}`,
        },
      })
      await tx.producto.update({
        where: { id: item.productoId },
        data: { stockActual: { decrement: item.cantidad } },
      })
    }

    for (const pago of input.pagos) {
      await tx.pago.create({
        data: {
          comandaId: comanda.id,
          medioPago: pago.medioPago,
          montoCentavos: pago.montoCentavos,
        },
      })
    }

    return comanda
  })
}
```

- [ ] **Step 4: Correr los tests de nuevo**

```bash
pnpm test tests/comandas-venta-directa.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/comandas tests/comandas-venta-directa.test.ts
git commit -m "feat: crearVentaDirecta with atomic stock decrement and mixed payments"
```

---

## Task 8: Cuentas abiertas — abrir comanda y agregar items

**Files:**
- Modify: `src/features/comandas/service.ts`
- Test: `tests/comandas-cuenta-abierta.test.ts`

**Interfaces:**
- Consumes: lo mismo que Task 7, más `crearVentaDirecta` ya existente en el mismo archivo.
- Produces: `abrirComanda(input)`, `agregarItemComanda(input)`, `listComandasAbiertas()` agregadas a `comandas/service.ts` — Task 9 depende de `agregarItemComanda` existiendo antes de cerrar.

- [ ] **Step 1: Escribir el test**

```ts
// tests/comandas-cuenta-abierta.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { abrirComanda, agregarItemComanda, listComandasAbiertas } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: {
      nombre: "Fernet",
      categoriaId: categoria.id,
      costoCentavos: 500000,
      precioCentavos: 900000,
      stockActual: 5,
    },
  })
  productoId = producto.id
})

describe("cuentas abiertas", () => {
  it("abre una comanda de tipo evento con referencia", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 1" })
    expect(comanda.estado).toBe("abierta")
    expect(comanda.tipo).toBe("evento")
    expect(comanda.referencia).toBe("Quincho 1")
  })

  it("agregar un item descuenta stock inmediatamente, antes de cobrar", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Grupo Paintball" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 2, usuarioId })

    const producto = await prisma.producto.findUniqueOrThrow({ where: { id: productoId } })
    expect(producto.stockActual).toBe(3)

    const comandaActualizada = await prisma.comanda.findUniqueOrThrow({
      where: { id: comanda.id },
    })
    expect(comandaActualizada.estado).toBe("abierta") // sigue abierta, no se cobró
  })

  it("rechaza agregar items a una comanda que no está abierta", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 2" })
    await prisma.comanda.update({ where: { id: comanda.id }, data: { estado: "cobrada" } })

    await expect(
      agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 1, usuarioId })
    ).rejects.toThrow(/abierta/i)
  })

  it("lista solo las comandas en estado abierta", async () => {
    await abrirComanda({ usuarioId, referencia: "Abierta 1" })
    const cerrada = await abrirComanda({ usuarioId, referencia: "Cerrada 1" })
    await prisma.comanda.update({ where: { id: cerrada.id }, data: { estado: "cobrada" } })

    const abiertas = await listComandasAbiertas()
    expect(abiertas.map((c) => c.referencia)).toEqual(["Abierta 1"])
  })
})
```

- [ ] **Step 2: Correr y verificar que falla**

```bash
pnpm test tests/comandas-cuenta-abierta.test.ts
```

Expected: FAIL — `abrirComanda` no existe.

- [ ] **Step 3: Agregar las funciones al service**

```ts
// src/features/comandas/service.ts — agregar al final del archivo existente

interface AbrirComandaInput {
  usuarioId: string
  referencia: string
}

export function abrirComanda(input: AbrirComandaInput) {
  return prisma.comanda.create({
    data: {
      tipo: "evento",
      estado: "abierta",
      referencia: input.referencia,
      usuarioAperturaId: input.usuarioId,
    },
  })
}

interface AgregarItemComandaInput {
  comandaId: string
  productoId: string
  cantidad: number
  usuarioId: string
}

export async function agregarItemComanda(input: AgregarItemComandaInput) {
  return prisma.$transaction(async (tx) => {
    const comanda = await tx.comanda.findUniqueOrThrow({ where: { id: input.comandaId } })
    if (comanda.estado !== "abierta") {
      throw new Error("La comanda no está abierta")
    }

    const producto = await tx.producto.findUniqueOrThrow({ where: { id: input.productoId } })
    if (producto.stockActual < input.cantidad) {
      throw new Error(`Stock insuficiente para ${producto.nombre}`)
    }

    const item = await tx.comandaItem.create({
      data: {
        comandaId: input.comandaId,
        productoId: input.productoId,
        cantidad: input.cantidad,
        precioUnitarioCentavos: producto.precioCentavos,
      },
    })

    await tx.movimientoStock.create({
      data: {
        productoId: input.productoId,
        usuarioId: input.usuarioId,
        tipo: "venta",
        cantidad: -input.cantidad,
        motivo: `Comanda ${input.comandaId}`,
      },
    })

    await tx.producto.update({
      where: { id: input.productoId },
      data: { stockActual: { decrement: input.cantidad } },
    })

    return item
  })
}

export function listComandasAbiertas() {
  return prisma.comanda.findMany({
    where: { estado: "abierta" },
    include: { items: { include: { producto: true } } },
    orderBy: { fechaApertura: "asc" },
  })
}
```

- [ ] **Step 4: Correr los tests de nuevo**

```bash
pnpm test tests/comandas-cuenta-abierta.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/comandas/service.ts tests/comandas-cuenta-abierta.test.ts
git commit -m "feat: abrir comanda and agregar item with immediate stock decrement"
```

---

## Task 9: Cerrar comanda con pago(s)

**Files:**
- Modify: `src/features/comandas/service.ts`
- Create: `src/features/comandas/actions.ts`
- Test: `tests/comandas-cerrar.test.ts`

**Interfaces:**
- Consumes: `abrirComanda`, `agregarItemComanda` (Task 8), `crearVentaDirecta` (Task 7).
- Produces: `cerrarComanda(input)` en `comandas/service.ts`; Server Actions `crearVentaDirectaAction`, `abrirComandaAction`, `agregarItemComandaAction`, `cerrarComandaAction`, `listComandasAbiertasAction` en `comandas/actions.ts` — usadas por la UI del POS (Tasks 12-13).

- [ ] **Step 1: Escribir el test**

```ts
// tests/comandas-cerrar.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import { abrirComanda, agregarItemComanda, cerrarComanda } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Cajero", email: "cajero@test.com", passwordHash: "x", rol: "cajero" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: { nombre: "Cerveza", categoriaId: categoria.id, costoCentavos: 80000, precioCentavos: 150000, stockActual: 10 },
  })
  productoId = producto.id
})

describe("cerrarComanda", () => {
  it("cierra la comanda con un pago único y calcula el total desde los items", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 1" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 3, usuarioId })

    const cerrada = await cerrarComanda({
      comandaId: comanda.id,
      pagos: [{ medioPago: "efectivo", montoCentavos: 450000 }],
    })

    expect(cerrada.estado).toBe("cobrada")
    expect(cerrada.fechaCierre).not.toBeNull()
  })

  it("acepta pago mixto que en conjunto cubre el total", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Grupo Paintball" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 2, usuarioId })

    const cerrada = await cerrarComanda({
      comandaId: comanda.id,
      pagos: [
        { medioPago: "efectivo", montoCentavos: 200000 },
        { medioPago: "transferencia", montoCentavos: 100000 },
      ],
    })
    expect(cerrada.estado).toBe("cobrada")

    const pagos = await prisma.pago.findMany({ where: { comandaId: comanda.id } })
    expect(pagos).toHaveLength(2)
  })

  it("rechaza el cierre si el pago no cubre el total consumido", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 3" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 5, usuarioId })

    await expect(
      cerrarComanda({
        comandaId: comanda.id,
        pagos: [{ medioPago: "efectivo", montoCentavos: 1 }],
      })
    ).rejects.toThrow(/pago/i)

    const sinCerrar = await prisma.comanda.findUniqueOrThrow({ where: { id: comanda.id } })
    expect(sinCerrar.estado).toBe("abierta")
  })

  it("rechaza cerrar una comanda que ya está cobrada", async () => {
    const comanda = await abrirComanda({ usuarioId, referencia: "Quincho 4" })
    await agregarItemComanda({ comandaId: comanda.id, productoId, cantidad: 1, usuarioId })
    await cerrarComanda({ comandaId: comanda.id, pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }] })

    await expect(
      cerrarComanda({ comandaId: comanda.id, pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }] })
    ).rejects.toThrow(/abierta/i)
  })
})
```

- [ ] **Step 2: Correr y verificar que falla**

```bash
pnpm test tests/comandas-cerrar.test.ts
```

Expected: FAIL — `cerrarComanda` no existe.

- [ ] **Step 3: Implementar `cerrarComanda`**

```ts
// src/features/comandas/service.ts — agregar al final del archivo existente

interface CerrarComandaInput {
  comandaId: string
  pagos: PagoInput[]
}

export async function cerrarComanda(input: CerrarComandaInput) {
  return prisma.$transaction(async (tx) => {
    const comanda = await tx.comanda.findUniqueOrThrow({
      where: { id: input.comandaId },
      include: { items: true },
    })
    if (comanda.estado !== "abierta") {
      throw new Error("La comanda no está abierta")
    }

    const totalCentavos = comanda.items.reduce(
      (acc, item) => acc + item.cantidad * item.precioUnitarioCentavos,
      0
    )
    const totalPagado = input.pagos.reduce((acc, p) => acc + p.montoCentavos, 0)
    if (totalPagado < totalCentavos) {
      throw new Error("El pago no cubre el total consumido en la comanda")
    }

    for (const pago of input.pagos) {
      await tx.pago.create({
        data: {
          comandaId: input.comandaId,
          medioPago: pago.medioPago,
          montoCentavos: pago.montoCentavos,
        },
      })
    }

    return tx.comanda.update({
      where: { id: input.comandaId },
      data: { estado: "cobrada", fechaCierre: new Date() },
    })
  })
}
```

- [ ] **Step 4: Correr los tests de nuevo**

```bash
pnpm test tests/comandas-cerrar.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Server Actions para todo el módulo de comandas**

```ts
// src/features/comandas/actions.ts
"use server"

import { auth } from "@/features/auth/auth"
import type { MedioPago } from "@prisma/client"
import {
  crearVentaDirecta,
  abrirComanda,
  agregarItemComanda,
  cerrarComanda,
  listComandasAbiertas,
} from "./service"

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

export async function crearVentaDirectaAction(input: {
  items: { productoId: string; cantidad: number }[]
  pagos: { medioPago: MedioPago; montoCentavos: number }[]
}) {
  const usuario = await requireUsuario()
  return crearVentaDirecta({ ...input, usuarioId: usuario.id })
}

export async function abrirComandaAction(input: { referencia: string }) {
  const usuario = await requireUsuario()
  return abrirComanda({ ...input, usuarioId: usuario.id })
}

export async function agregarItemComandaAction(input: {
  comandaId: string
  productoId: string
  cantidad: number
}) {
  const usuario = await requireUsuario()
  return agregarItemComanda({ ...input, usuarioId: usuario.id })
}

export async function cerrarComandaAction(input: {
  comandaId: string
  pagos: { medioPago: MedioPago; montoCentavos: number }[]
}) {
  await requireUsuario()
  return cerrarComanda(input)
}

export async function listComandasAbiertasAction() {
  await requireUsuario()
  return listComandasAbiertas()
}
```

- [ ] **Step 6: Commit**

```bash
git add src/features/comandas tests/comandas-cerrar.test.ts
git commit -m "feat: cerrarComanda plus Server Actions for the full comandas module"
```

---

## Task 10: Esquema de caja — CajaTurno, CajaMovimiento

**Files:**
- Modify: `prisma/schema.prisma`
- Modify: `tests/setup.ts`
- Test: `tests/schema-caja.test.ts`

**Interfaces:**
- Consumes: `Usuario` (Task 2).
- Produces: modelos `CajaTurno`, `CajaMovimiento` usados por `caja/service.ts` (Task 11).

- [ ] **Step 1: Agregar los modelos**

```prisma
// prisma/schema.prisma — agregar al final

enum EstadoCaja {
  abierta
  cerrada
}

model CajaTurno {
  id                     String     @id @default(cuid())
  usuarioAperturaId      String
  usuarioApertura        Usuario    @relation("CajaApertura", fields: [usuarioAperturaId], references: [id])
  montoInicialCentavos   Int
  fechaApertura          DateTime   @default(now())
  usuarioCierreId        String?
  usuarioCierre          Usuario?   @relation("CajaCierre", fields: [usuarioCierreId], references: [id])
  montoDeclaradoCentavos Int?
  fechaCierre            DateTime?
  estado                 EstadoCaja @default(abierta)

  movimientos CajaMovimiento[]
}

enum TipoCajaMovimiento {
  egreso
  ingreso_manual
}

model CajaMovimiento {
  id            String             @id @default(cuid())
  cajaTurnoId   String
  cajaTurno     CajaTurno          @relation(fields: [cajaTurnoId], references: [id])
  tipo          TipoCajaMovimiento
  montoCentavos Int
  motivo        String
  usuarioId     String
  usuario       Usuario            @relation(fields: [usuarioId], references: [id])
  fecha         DateTime           @default(now())
}
```

Prisma requiere nombrar las relaciones cuando hay dos FKs al mismo modelo (`usuarioAperturaId` y `usuarioCierreId` ambas apuntan a `Usuario`) — por eso `CajaTurno` usa `@relation("CajaApertura", ...)` y `@relation("CajaCierre", ...)` arriba. Reemplazar el `model Usuario` existente (de la Task 2/6) por esta versión con las relaciones inversas agregadas:

```prisma
model Usuario {
  id           String   @id @default(cuid())
  nombre       String
  email        String   @unique
  passwordHash String
  rol          Rol
  createdAt    DateTime @default(now())

  movimientosStock   MovimientoStock[]
  comandasAbiertas   Comanda[]
  cajaTurnosAbiertos CajaTurno[]      @relation("CajaApertura")
  cajaTurnosCerrados CajaTurno[]      @relation("CajaCierre")
  cajaMovimientos    CajaMovimiento[]
}
```

- [ ] **Step 2: Migrar**

```bash
pnpm exec prisma migrate dev --name caja_schema
dotenv -e .env.test -- pnpm exec prisma migrate deploy
```

- [ ] **Step 3: Actualizar `tests/setup.ts`**

```ts
// tests/setup.ts
import { beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

export async function resetDb() {
  await prisma.$transaction([
    prisma.cajaMovimiento.deleteMany(),
    prisma.cajaTurno.deleteMany(),
    prisma.pago.deleteMany(),
    prisma.comandaItem.deleteMany(),
    prisma.comanda.deleteMany(),
    prisma.movimientoStock.deleteMany(),
    prisma.producto.deleteMany(),
    prisma.categoria.deleteMany(),
    prisma.usuario.deleteMany(),
  ])
}

beforeEach(async () => {
  await resetDb()
})
```

- [ ] **Step 4: Test de constraints**

```ts
// tests/schema-caja.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"

let usuarioId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Admin", email: "admin@test.com", passwordHash: "x", rol: "admin" },
  })
  usuarioId = usuario.id
})

describe("esquema de caja", () => {
  it("abre un turno de caja con monto inicial", async () => {
    const turno = await prisma.cajaTurno.create({
      data: { usuarioAperturaId: usuarioId, montoInicialCentavos: 500000 },
    })
    expect(turno.estado).toBe("abierta")
  })

  it("registra un movimiento de egreso ligado al turno", async () => {
    const turno = await prisma.cajaTurno.create({
      data: { usuarioAperturaId: usuarioId, montoInicialCentavos: 500000 },
    })
    const movimiento = await prisma.cajaMovimiento.create({
      data: {
        cajaTurnoId: turno.id,
        tipo: "egreso",
        montoCentavos: 20000,
        motivo: "Compra de hielo",
        usuarioId,
      },
    })
    expect(movimiento.tipo).toBe("egreso")
  })

  it("cierra el turno con monto declarado", async () => {
    const turno = await prisma.cajaTurno.create({
      data: { usuarioAperturaId: usuarioId, montoInicialCentavos: 500000 },
    })
    const cerrado = await prisma.cajaTurno.update({
      where: { id: turno.id },
      data: {
        estado: "cerrada",
        usuarioCierreId: usuarioId,
        montoDeclaradoCentavos: 480000,
        fechaCierre: new Date(),
      },
    })
    expect(cerrado.estado).toBe("cerrada")
  })
})
```

- [ ] **Step 5: Correr los tests**

```bash
pnpm test tests/schema-caja.test.ts
```

Expected: 3 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma prisma/migrations tests/setup.ts tests/schema-caja.test.ts
git commit -m "feat: caja schema (CajaTurno, CajaMovimiento)"
```

---

## Task 11: Control de caja — abrir, egreso, cerrar

**Files:**
- Create: `src/features/caja/service.ts`
- Create: `src/features/caja/actions.ts`
- Test: `tests/caja.test.ts`

**Interfaces:**
- Consumes: `prisma`, modelos `CajaTurno`/`CajaMovimiento` (Task 10), `Pago` (Task 6), `auth()` (Task 3).
- Produces: `abrirCaja(input)`, `registrarEgresoCaja(input)`, `cerrarCaja(input)`, `getCajaAbierta()` en `caja/service.ts`; Server Actions equivalentes en `caja/actions.ts` — usadas por la UI de admin (Task 14).

- [ ] **Step 1: Escribir el test**

```ts
// tests/caja.test.ts
import { describe, it, expect, beforeEach } from "vitest"
import { prisma } from "@/lib/prisma"
import {
  abrirCaja,
  registrarEgresoCaja,
  cerrarCaja,
  getCajaAbierta,
} from "@/features/caja/service"
import { crearVentaDirecta } from "@/features/comandas/service"

let usuarioId: string
let productoId: string

beforeEach(async () => {
  const usuario = await prisma.usuario.create({
    data: { nombre: "Admin", email: "admin@test.com", passwordHash: "x", rol: "admin" },
  })
  usuarioId = usuario.id
  const categoria = await prisma.categoria.create({ data: { nombre: "Bebidas" } })
  const producto = await prisma.producto.create({
    data: { nombre: "Cerveza", categoriaId: categoria.id, costoCentavos: 80000, precioCentavos: 150000, stockActual: 50 },
  })
  productoId = producto.id
})

describe("caja/service", () => {
  it("abre una caja y la expone como caja abierta actual", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    const abierta = await getCajaAbierta()
    expect(abierta?.montoInicialCentavos).toBe(500000)
  })

  it("rechaza abrir una segunda caja mientras hay una abierta", async () => {
    await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    await expect(abrirCaja({ usuarioId, montoInicialCentavos: 100000 })).rejects.toThrow(/abierta/i)
  })

  it("cierra la caja calculando la diferencia entre lo esperado y lo declarado", async () => {
    const turno = await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })

    // Una venta en efectivo suma al efectivo esperado
    await crearVentaDirecta({
      usuarioId,
      items: [{ productoId, cantidad: 1 }],
      pagos: [{ medioPago: "efectivo", montoCentavos: 150000 }],
    })

    // Un egreso resta del efectivo esperado
    await registrarEgresoCaja({
      cajaTurnoId: turno.id,
      montoCentavos: 20000,
      motivo: "Compra de hielo",
      usuarioId,
    })

    // Esperado: 500000 + 150000 - 20000 = 630000
    const cerrado = await cerrarCaja({
      cajaTurnoId: turno.id,
      montoDeclaradoCentavos: 625000,
      usuarioId,
    })

    expect(cerrado.estado).toBe("cerrada")
    expect(cerrado.montoDeclaradoCentavos).toBe(625000)
    expect(cerrado.efectivoEsperadoCentavos).toBe(630000)
    expect(cerrado.diferenciaCentavos).toBe(-5000)
  })

  it("rechaza registrar un egreso si la caja no está abierta", async () => {
    const turno = await abrirCaja({ usuarioId, montoInicialCentavos: 500000 })
    await cerrarCaja({ cajaTurnoId: turno.id, montoDeclaradoCentavos: 500000, usuarioId })

    await expect(
      registrarEgresoCaja({ cajaTurnoId: turno.id, montoCentavos: 1000, motivo: "x", usuarioId })
    ).rejects.toThrow(/abierta/i)
  })
})
```

- [ ] **Step 2: Correr y verificar que falla**

```bash
pnpm test tests/caja.test.ts
```

Expected: FAIL — módulo inexistente.

- [ ] **Step 3: Implementar el service**

```ts
// src/features/caja/service.ts
import { prisma } from "@/lib/prisma"

interface AbrirCajaInput {
  usuarioId: string
  montoInicialCentavos: number
}

export async function abrirCaja(input: AbrirCajaInput) {
  const abierta = await prisma.cajaTurno.findFirst({ where: { estado: "abierta" } })
  if (abierta) {
    throw new Error("Ya hay una caja abierta. Cerrala antes de abrir una nueva.")
  }
  return prisma.cajaTurno.create({
    data: {
      usuarioAperturaId: input.usuarioId,
      montoInicialCentavos: input.montoInicialCentavos,
    },
  })
}

export function getCajaAbierta() {
  return prisma.cajaTurno.findFirst({ where: { estado: "abierta" } })
}

interface RegistrarEgresoInput {
  cajaTurnoId: string
  montoCentavos: number
  motivo: string
  usuarioId: string
}

export async function registrarEgresoCaja(input: RegistrarEgresoInput) {
  const turno = await prisma.cajaTurno.findUniqueOrThrow({ where: { id: input.cajaTurnoId } })
  if (turno.estado !== "abierta") {
    throw new Error("La caja no está abierta")
  }
  if (input.montoCentavos <= 0) {
    throw new Error("El monto del egreso debe ser positivo")
  }
  return prisma.cajaMovimiento.create({
    data: {
      cajaTurnoId: input.cajaTurnoId,
      tipo: "egreso",
      montoCentavos: input.montoCentavos,
      motivo: input.motivo,
      usuarioId: input.usuarioId,
    },
  })
}

interface CerrarCajaInput {
  cajaTurnoId: string
  montoDeclaradoCentavos: number
  usuarioId: string
}

export async function cerrarCaja(input: CerrarCajaInput) {
  const turno = await prisma.cajaTurno.findUniqueOrThrow({ where: { id: input.cajaTurnoId } })
  if (turno.estado !== "abierta") {
    throw new Error("La caja no está abierta")
  }

  const pagosEfectivo = await prisma.pago.aggregate({
    where: {
      medioPago: "efectivo",
      fecha: { gte: turno.fechaApertura },
      comanda: { estado: "cobrada" },
    },
    _sum: { montoCentavos: true },
  })

  const egresos = await prisma.cajaMovimiento.aggregate({
    where: { cajaTurnoId: input.cajaTurnoId, tipo: "egreso" },
    _sum: { montoCentavos: true },
  })

  const efectivoEsperadoCentavos =
    turno.montoInicialCentavos +
    (pagosEfectivo._sum.montoCentavos ?? 0) -
    (egresos._sum.montoCentavos ?? 0)

  const cerrado = await prisma.cajaTurno.update({
    where: { id: input.cajaTurnoId },
    data: {
      estado: "cerrada",
      usuarioCierreId: input.usuarioId,
      montoDeclaradoCentavos: input.montoDeclaradoCentavos,
      fechaCierre: new Date(),
    },
  })

  return {
    ...cerrado,
    efectivoEsperadoCentavos,
    diferenciaCentavos: input.montoDeclaradoCentavos - efectivoEsperadoCentavos,
  }
}
```

> **Nota sobre el cálculo de efectivo esperado:** se filtra `Pago` por `fecha >= turno.fechaApertura` y `comanda.estado === "cobrada"` en vez de agregar un `cajaTurnoId` directo en `Pago`, porque el modelo de `Pago` (Task 6) no conoce el turno de caja — evita acoplar el módulo de comandas al de caja. Esto asume que solo hay una caja abierta a la vez (confirmado en el alcance de Fase 1); si en el futuro se soportan cajas simultáneas, `Pago` va a necesitar una referencia directa a `CajaTurno`.

- [ ] **Step 4: Correr los tests de nuevo**

```bash
pnpm test tests/caja.test.ts
```

Expected: 4 tests PASS.

- [ ] **Step 5: Server Actions**

```ts
// src/features/caja/actions.ts
"use server"

import { auth } from "@/features/auth/auth"
import { abrirCaja, registrarEgresoCaja, cerrarCaja, getCajaAbierta } from "./service"

async function requireUsuario() {
  const session = await auth()
  if (!session?.user) throw new Error("No autorizado")
  return session.user
}

export async function abrirCajaAction(input: { montoInicialCentavos: number }) {
  const usuario = await requireUsuario()
  return abrirCaja({ ...input, usuarioId: usuario.id })
}

export async function registrarEgresoCajaAction(input: {
  cajaTurnoId: string
  montoCentavos: number
  motivo: string
}) {
  const usuario = await requireUsuario()
  return registrarEgresoCaja({ ...input, usuarioId: usuario.id })
}

export async function cerrarCajaAction(input: {
  cajaTurnoId: string
  montoDeclaradoCentavos: number
}) {
  const usuario = await requireUsuario()
  return cerrarCaja({ ...input, usuarioId: usuario.id })
}

export async function getCajaAbiertaAction() {
  await requireUsuario()
  return getCajaAbierta()
}
```

- [ ] **Step 6: Commit**

```bash
git add src/features/caja tests/caja.test.ts
git commit -m "feat: caja apertura/egreso/cierre with expected-vs-declared cash diff"
```

---

## Task 12: UI del POS — venta directa

**Files:**
- Create: `src/app/pos/page.tsx`
- Create: `src/features/comandas/components/PosGrid.tsx`
- Create: `src/features/comandas/components/Carrito.tsx`

**Interfaces:**
- Consumes: `crearVentaDirectaAction` (Task 9), `listProductos` (Task 4).

- [ ] **Step 1: Página del POS (Server Component que lee productos y pasa a un client component)**

```tsx
// src/app/pos/page.tsx
import { listProductos } from "@/features/productos/service"
import { PosGrid } from "@/features/comandas/components/PosGrid"

export default async function PosPage() {
  const productos = await listProductos()
  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Venta directa</h1>
      <PosGrid productos={productos} />
    </div>
  )
}
```

- [ ] **Step 2: Carrito con estado optimista y confirmación de venta**

```tsx
// src/features/comandas/components/Carrito.tsx
"use client"

import { useOptimistic, useState, useTransition } from "react"
import { crearVentaDirectaAction } from "../actions"
import type { Producto } from "@prisma/client"

interface LineaCarrito {
  producto: Producto
  cantidad: number
}

export function Carrito({
  lineas,
  onVentaConfirmada,
}: {
  lineas: LineaCarrito[]
  onVentaConfirmada: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const totalCentavos = lineas.reduce(
    (acc, l) => acc + l.producto.precioCentavos * l.cantidad,
    0
  )

  function confirmarVenta() {
    setError(null)
    startTransition(async () => {
      try {
        await crearVentaDirectaAction({
          items: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })),
          pagos: [{ medioPago: "efectivo", montoCentavos: totalCentavos }],
        })
        onVentaConfirmada()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar la venta")
      }
    })
  }

  return (
    <div className="rounded-lg border bg-white p-4">
      <h2 className="mb-2 font-semibold">Carrito</h2>
      {lineas.length === 0 && <p className="text-neutral-500">Sin productos</p>}
      <ul className="mb-4 space-y-1">
        {lineas.map((l) => (
          <li key={l.producto.id} className="flex justify-between text-sm">
            <span>
              {l.cantidad}x {l.producto.nombre}
            </span>
            <span>${((l.producto.precioCentavos * l.cantidad) / 100).toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <div className="mb-4 flex justify-between font-bold">
        <span>Total</span>
        <span>${(totalCentavos / 100).toFixed(2)}</span>
      </div>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      <button
        onClick={confirmarVenta}
        disabled={lineas.length === 0 || isPending}
        className="w-full rounded bg-green-600 py-3 text-lg font-semibold text-white disabled:opacity-50"
      >
        {isPending ? "Cobrando..." : "Cobrar (efectivo)"}
      </button>
    </div>
  )
}
```

> **Nota:** el pago mixto/transferencia en el modal de cobro queda para una iteración de UI posterior al alcance de esta task — el `service`/`action` ya lo soportan (Task 7), la UI de esta task cubre el camino más común (efectivo, un solo pago) para no bloquear la entrega del flujo principal.

- [ ] **Step 3: Grilla táctil de productos**

```tsx
// src/features/comandas/components/PosGrid.tsx
"use client"

import { useState } from "react"
import type { Producto } from "@prisma/client"
import { Carrito } from "./Carrito"

export function PosGrid({ productos }: { productos: Producto[] }) {
  const [cantidades, setCantidades] = useState<Record<string, number>>({})

  function agregarAlCarrito(producto: Producto) {
    setCantidades((prev) => ({ ...prev, [producto.id]: (prev[producto.id] ?? 0) + 1 }))
  }

  function vaciarCarrito() {
    setCantidades({})
  }

  const lineas = productos
    .filter((p) => cantidades[p.id] > 0)
    .map((p) => ({ producto: p, cantidad: cantidades[p.id] }))

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-3">
        {productos.map((producto) => (
          <button
            key={producto.id}
            onClick={() => agregarAlCarrito(producto)}
            className="rounded-lg border bg-white p-4 text-left shadow-sm active:scale-95"
          >
            <p className="font-medium">{producto.nombre}</p>
            <p className="text-sm text-neutral-500">
              ${(producto.precioCentavos / 100).toFixed(2)}
            </p>
          </button>
        ))}
      </div>
      <Carrito lineas={lineas} onVentaConfirmada={vaciarCarrito} />
    </div>
  )
}
```

- [ ] **Step 4: Verificación manual**

```bash
pnpm dev
```

Loguearse (`/login`) e ir a `/pos`. Tocar 2-3 productos, confirmar que el carrito y el total se actualizan, y que "Cobrar" registra la venta sin error y vacía el carrito. Verificar en la base (Prisma Studio: `pnpm exec prisma studio`) que se creó la `Comanda` con estado `cobrada`, sus `ComandaItem`, el `Pago` y que `Producto.stockActual` bajó.

- [ ] **Step 5: Commit**

```bash
git add src/app/pos src/features/comandas/components
git commit -m "feat: POS UI for direct sales with optimistic cart"
```

---

## Task 13: UI de cuentas abiertas

**Files:**
- Create: `src/app/comandas/page.tsx`
- Create: `src/app/comandas/[id]/page.tsx`
- Create: `src/features/comandas/components/ListaComandas.tsx`
- Create: `src/features/comandas/components/DetalleComanda.tsx`
- Create: `src/features/comandas/components/AbrirComandaForm.tsx`

**Interfaces:**
- Consumes: `abrirComandaAction`, `agregarItemComandaAction`, `cerrarComandaAction`, `listComandasAbiertasAction` (Task 9), `listProductos` (Task 4).

- [ ] **Step 1: Página de listado + formulario de apertura**

```tsx
// src/app/comandas/page.tsx
import { listComandasAbiertasAction } from "@/features/comandas/actions"
import { ListaComandas } from "@/features/comandas/components/ListaComandas"
import { AbrirComandaForm } from "@/features/comandas/components/AbrirComandaForm"

export default async function ComandasPage() {
  const comandas = await listComandasAbiertasAction()
  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Cuentas abiertas</h1>
      <AbrirComandaForm />
      <ListaComandas comandas={comandas} />
    </div>
  )
}
```

```tsx
// src/features/comandas/components/AbrirComandaForm.tsx
"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { abrirComandaAction } from "../actions"

export function AbrirComandaForm() {
  const [referencia, setReferencia] = useState("")
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function abrir() {
    if (!referencia.trim()) return
    startTransition(async () => {
      const comanda = await abrirComandaAction({ referencia })
      setReferencia("")
      router.push(`/comandas/${comanda.id}`)
    })
  }

  return (
    <div className="mb-4 flex gap-2">
      <input
        value={referencia}
        onChange={(e) => setReferencia(e.target.value)}
        placeholder="Ej: Quincho 1, Grupo Paintball..."
        className="flex-1 rounded border px-3 py-2"
      />
      <button
        onClick={abrir}
        disabled={isPending || !referencia.trim()}
        className="rounded bg-neutral-900 px-4 py-2 text-white disabled:opacity-50"
      >
        Abrir cuenta
      </button>
    </div>
  )
}
```

- [ ] **Step 2: Lista de comandas abiertas**

```tsx
// src/features/comandas/components/ListaComandas.tsx
"use client"

import Link from "next/link"
import type { Comanda, ComandaItem, Producto } from "@prisma/client"

type ComandaConItems = Comanda & { items: (ComandaItem & { producto: Producto })[] }

export function ListaComandas({ comandas }: { comandas: ComandaConItems[] }) {
  if (comandas.length === 0) {
    return <p className="text-neutral-500">No hay cuentas abiertas</p>
  }
  return (
    <ul className="space-y-2">
      {comandas.map((comanda) => {
        const total = comanda.items.reduce(
          (acc, i) => acc + i.cantidad * i.precioUnitarioCentavos,
          0
        )
        return (
          <li key={comanda.id}>
            <Link
              href={`/comandas/${comanda.id}`}
              className="flex justify-between rounded-lg border bg-white p-4 shadow-sm"
            >
              <span className="font-medium">{comanda.referencia}</span>
              <span>${(total / 100).toFixed(2)}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
```

- [ ] **Step 3: Detalle de comanda — agregar items y cerrar**

```tsx
// src/app/comandas/[id]/page.tsx
import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { listProductos } from "@/features/productos/service"
import { DetalleComanda } from "@/features/comandas/components/DetalleComanda"

export default async function ComandaDetallePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const comanda = await prisma.comanda.findUnique({
    where: { id },
    include: { items: { include: { producto: true } } },
  })
  if (!comanda) notFound()

  const productos = await listProductos()

  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <DetalleComanda comanda={comanda} productos={productos} />
    </div>
  )
}
```

```tsx
// src/features/comandas/components/DetalleComanda.tsx
"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import type { Comanda, ComandaItem, Producto } from "@prisma/client"
import { agregarItemComandaAction, cerrarComandaAction } from "../actions"

type ComandaConItems = Comanda & { items: (ComandaItem & { producto: Producto })[] }

export function DetalleComanda({
  comanda,
  productos,
}: {
  comanda: ComandaConItems
  productos: Producto[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const total = comanda.items.reduce(
    (acc, i) => acc + i.cantidad * i.precioUnitarioCentavos,
    0
  )

  function agregarProducto(productoId: string) {
    startTransition(async () => {
      setError(null)
      try {
        await agregarItemComandaAction({ comandaId: comanda.id, productoId, cantidad: 1 })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al agregar el producto")
      }
    })
  }

  function cerrarYCobrar() {
    startTransition(async () => {
      setError(null)
      try {
        await cerrarComandaAction({
          comandaId: comanda.id,
          pagos: [{ medioPago: "efectivo", montoCentavos: total }],
        })
        router.push("/comandas")
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cerrar la comanda")
      }
    })
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{comanda.referencia}</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-3">
          {productos.map((producto) => (
            <button
              key={producto.id}
              onClick={() => agregarProducto(producto.id)}
              disabled={isPending}
              className="rounded-lg border bg-white p-4 text-left shadow-sm active:scale-95 disabled:opacity-50"
            >
              <p className="font-medium">{producto.nombre}</p>
              <p className="text-sm text-neutral-500">
                ${(producto.precioCentavos / 100).toFixed(2)}
              </p>
            </button>
          ))}
        </div>
        <div className="rounded-lg border bg-white p-4">
          <h2 className="mb-2 font-semibold">Consumo</h2>
          <ul className="mb-4 space-y-1">
            {comanda.items.map((item) => (
              <li key={item.id} className="flex justify-between text-sm">
                <span>
                  {item.cantidad}x {item.producto.nombre}
                </span>
                <span>${((item.cantidad * item.precioUnitarioCentavos) / 100).toFixed(2)}</span>
              </li>
            ))}
          </ul>
          <div className="mb-4 flex justify-between font-bold">
            <span>Total</span>
            <span>${(total / 100).toFixed(2)}</span>
          </div>
          {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
          <button
            onClick={cerrarYCobrar}
            disabled={isPending || comanda.items.length === 0}
            className="w-full rounded bg-green-600 py-3 text-lg font-semibold text-white disabled:opacity-50"
          >
            {isPending ? "Cerrando..." : "Cerrar y cobrar (efectivo)"}
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Verificación manual**

```bash
pnpm dev
```

Ir a `/comandas`, abrir una cuenta ("Quincho 1"), agregar 2-3 productos, confirmar que el total se actualiza y que "Cerrar y cobrar" mueve la comanda a `cobrada` y redirige a `/comandas` (ya no debe listarse, porque `listComandasAbiertasAction` solo trae `abierta`).

- [ ] **Step 5: Commit**

```bash
git add src/app/comandas src/features/comandas/components
git commit -m "feat: UI for opening, adding items to and closing tabs (cuentas abiertas)"
```

---

## Task 14: UI de administración — catálogo, stock y caja

**Files:**
- Create: `src/app/admin/productos/page.tsx`
- Create: `src/features/productos/components/ProductoForm.tsx`
- Create: `src/features/productos/components/ProductoList.tsx`
- Create: `src/features/productos/components/StockMovimientoForm.tsx`
- Create: `src/app/admin/caja/page.tsx`
- Create: `src/features/caja/components/CajaPanel.tsx`

**Interfaces:**
- Consumes: `crearProductoAction`, `actualizarProductoAction` (Task 4), `registrarEntradaStockAction`, `registrarAjusteStockAction` (Task 5), `abrirCajaAction`, `registrarEgresoCajaAction`, `cerrarCajaAction`, `getCajaAbiertaAction` (Task 11).

- [ ] **Step 1: Página de catálogo (Server Component)**

```tsx
// src/app/admin/productos/page.tsx
import { listProductos, listProductosStockBajo } from "@/features/productos/service"
import { prisma } from "@/lib/prisma"
import { ProductoList } from "@/features/productos/components/ProductoList"
import { ProductoForm } from "@/features/productos/components/ProductoForm"
import { StockMovimientoForm } from "@/features/productos/components/StockMovimientoForm"

export default async function AdminProductosPage() {
  const [productos, stockBajo, categorias] = await Promise.all([
    listProductos(),
    listProductosStockBajo(),
    prisma.categoria.findMany({ orderBy: { nombre: "asc" } }),
  ])

  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Catálogo de productos</h1>
      {stockBajo.length > 0 && (
        <div className="mb-4 rounded border border-amber-400 bg-amber-50 p-3 text-sm text-amber-800">
          Stock bajo: {stockBajo.map((p) => p.nombre).join(", ")}
        </div>
      )}
      <ProductoForm categorias={categorias} />
      <ProductoList productos={productos} stockBajoIds={new Set(stockBajo.map((p) => p.id))} />
      <StockMovimientoForm productos={productos} />
    </div>
  )
}
```

- [ ] **Step 2: Formulario de alta de producto**

```tsx
// src/features/productos/components/ProductoForm.tsx
"use client"

import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import type { Categoria } from "@prisma/client"
import { crearProductoAction } from "../actions"

export function ProductoForm({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function submit(formData: FormData) {
    setError(null)
    startTransition(async () => {
      try {
        await crearProductoAction({
          nombre: String(formData.get("nombre")),
          categoriaId: String(formData.get("categoriaId")),
          codigoBarras: String(formData.get("codigoBarras") || "") || undefined,
          costoCentavos: Math.round(Number(formData.get("costo")) * 100),
          precioCentavos: Math.round(Number(formData.get("precio")) * 100),
          stockActual: Number(formData.get("stockActual") || 0),
          stockMinimo: Number(formData.get("stockMinimo") || 0),
        })
        formRef.current?.reset()
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al crear el producto")
      }
    })
  }

  return (
    <form
      ref={formRef}
      action={submit}
      className="mb-6 grid grid-cols-2 gap-3 rounded-lg border bg-white p-4 md:grid-cols-4"
    >
      <input name="nombre" placeholder="Nombre" required className="rounded border px-3 py-2" />
      <select name="categoriaId" required className="rounded border px-3 py-2">
        <option value="">Categoría...</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </select>
      <input name="codigoBarras" placeholder="Código de barras (opcional)" className="rounded border px-3 py-2" />
      <input name="costo" type="number" step="0.01" placeholder="Costo" required className="rounded border px-3 py-2" />
      <input name="precio" type="number" step="0.01" placeholder="Precio de venta" required className="rounded border px-3 py-2" />
      <input name="stockActual" type="number" placeholder="Stock inicial" className="rounded border px-3 py-2" />
      <input name="stockMinimo" type="number" placeholder="Stock mínimo" className="rounded border px-3 py-2" />
      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-neutral-900 px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Guardando..." : "Agregar producto"}
      </button>
      {error && <p className="col-span-full text-sm text-red-600">{error}</p>}
    </form>
  )
}
```

- [ ] **Step 3: Listado con alerta de stock bajo**

```tsx
// src/features/productos/components/ProductoList.tsx
import type { Producto } from "@prisma/client"

export function ProductoList({
  productos,
  stockBajoIds,
}: {
  productos: Producto[]
  stockBajoIds: Set<string>
}) {
  return (
    <table className="w-full rounded-lg border bg-white text-sm">
      <thead>
        <tr className="border-b bg-neutral-50 text-left">
          <th className="p-2">Nombre</th>
          <th className="p-2">Precio</th>
          <th className="p-2">Stock</th>
          <th className="p-2">Mínimo</th>
        </tr>
      </thead>
      <tbody>
        {productos.map((p) => (
          <tr key={p.id} className={`border-b ${stockBajoIds.has(p.id) ? "bg-amber-50" : ""}`}>
            <td className="p-2">{p.nombre}</td>
            <td className="p-2">${(p.precioCentavos / 100).toFixed(2)}</td>
            <td className="p-2">{p.stockActual}</td>
            <td className="p-2">{p.stockMinimo}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
```

- [ ] **Step 4: Formulario de movimientos de stock (entrada / ajuste)**

```tsx
// src/features/productos/components/StockMovimientoForm.tsx
"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import type { Producto } from "@prisma/client"
import { registrarEntradaStockAction, registrarAjusteStockAction } from "@/features/stock/actions"

export function StockMovimientoForm({ productos }: { productos: Producto[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [productoId, setProductoId] = useState("")
  const [tipo, setTipo] = useState<"entrada" | "ajuste">("entrada")
  const [cantidad, setCantidad] = useState("")
  const [motivo, setMotivo] = useState("")

  function registrar() {
    setError(null)
    const cantidadNum = Number(cantidad)
    startTransition(async () => {
      try {
        if (tipo === "entrada") {
          await registrarEntradaStockAction({ productoId, cantidad: cantidadNum, motivo })
        } else {
          await registrarAjusteStockAction({ productoId, cantidad: cantidadNum, motivo })
        }
        setCantidad("")
        setMotivo("")
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar el movimiento")
      }
    })
  }

  return (
    <div className="mt-6 max-w-lg rounded-lg border bg-white p-4">
      <h2 className="mb-2 font-semibold">Movimiento de stock</h2>
      <div className="grid grid-cols-2 gap-3">
        <select
          value={productoId}
          onChange={(e) => setProductoId(e.target.value)}
          className="col-span-2 rounded border px-3 py-2"
        >
          <option value="">Producto...</option>
          {productos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre} (stock: {p.stockActual})
            </option>
          ))}
        </select>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as "entrada" | "ajuste")}
          className="rounded border px-3 py-2"
        >
          <option value="entrada">Entrada (reposición)</option>
          <option value="ajuste">Ajuste (merma/rotura, puede ser negativo)</option>
        </select>
        <input
          type="number"
          placeholder={tipo === "entrada" ? "Cantidad a sumar" : "Cantidad (ej: -3)"}
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
          className="rounded border px-3 py-2"
        />
        <input
          placeholder="Motivo"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className="col-span-2 rounded border px-3 py-2"
        />
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <button
        onClick={registrar}
        disabled={isPending || !productoId || !cantidad}
        className="mt-3 w-full rounded bg-neutral-900 py-2 text-white disabled:opacity-50"
      >
        {isPending ? "Registrando..." : "Registrar movimiento"}
      </button>
    </div>
  )
}
```

- [ ] **Step 5: Panel de caja**

```tsx
// src/app/admin/caja/page.tsx
import { getCajaAbiertaAction } from "@/features/caja/actions"
import { CajaPanel } from "@/features/caja/components/CajaPanel"

export default async function AdminCajaPage() {
  const cajaAbierta = await getCajaAbiertaAction()
  return (
    <div className="min-h-screen bg-neutral-50 p-4">
      <h1 className="mb-4 text-2xl font-bold">Caja</h1>
      <CajaPanel cajaAbierta={cajaAbierta} />
    </div>
  )
}
```

```tsx
// src/features/caja/components/CajaPanel.tsx
"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import type { CajaTurno } from "@prisma/client"
import { abrirCajaAction, registrarEgresoCajaAction, cerrarCajaAction } from "../actions"

export function CajaPanel({ cajaAbierta }: { cajaAbierta: CajaTurno | null }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [montoInicial, setMontoInicial] = useState("")
  const [egresoMonto, setEgresoMonto] = useState("")
  const [egresoMotivo, setEgresoMotivo] = useState("")
  const [montoDeclarado, setMontoDeclarado] = useState("")

  function abrir() {
    startTransition(async () => {
      setError(null)
      try {
        await abrirCajaAction({ montoInicialCentavos: Math.round(Number(montoInicial) * 100) })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al abrir caja")
      }
    })
  }

  function registrarEgreso() {
    if (!cajaAbierta) return
    startTransition(async () => {
      setError(null)
      try {
        await registrarEgresoCajaAction({
          cajaTurnoId: cajaAbierta.id,
          montoCentavos: Math.round(Number(egresoMonto) * 100),
          motivo: egresoMotivo,
        })
        setEgresoMonto("")
        setEgresoMotivo("")
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al registrar el egreso")
      }
    })
  }

  function cerrar() {
    if (!cajaAbierta) return
    startTransition(async () => {
      setError(null)
      try {
        await cerrarCajaAction({
          cajaTurnoId: cajaAbierta.id,
          montoDeclaradoCentavos: Math.round(Number(montoDeclarado) * 100),
        })
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cerrar caja")
      }
    })
  }

  if (!cajaAbierta) {
    return (
      <div className="max-w-sm rounded-lg border bg-white p-4">
        <h2 className="mb-2 font-semibold">Abrir caja</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Monto inicial"
          value={montoInicial}
          onChange={(e) => setMontoInicial(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <button
          onClick={abrir}
          disabled={isPending || !montoInicial}
          className="w-full rounded bg-neutral-900 py-2 text-white disabled:opacity-50"
        >
          Abrir caja
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-sm space-y-4">
      <div className="rounded-lg border bg-white p-4">
        <h2 className="mb-2 font-semibold">Egreso rápido</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Monto"
          value={egresoMonto}
          onChange={(e) => setEgresoMonto(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        <input
          placeholder="Motivo"
          value={egresoMotivo}
          onChange={(e) => setEgresoMotivo(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        <button
          onClick={registrarEgreso}
          disabled={isPending || !egresoMonto || !egresoMotivo}
          className="w-full rounded bg-neutral-700 py-2 text-white disabled:opacity-50"
        >
          Registrar egreso
        </button>
      </div>
      <div className="rounded-lg border bg-white p-4">
        <h2 className="mb-2 font-semibold">Cerrar caja</h2>
        <input
          type="number"
          step="0.01"
          placeholder="Efectivo contado"
          value={montoDeclarado}
          onChange={(e) => setMontoDeclarado(e.target.value)}
          className="mb-2 w-full rounded border px-3 py-2"
        />
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <button
          onClick={cerrar}
          disabled={isPending || !montoDeclarado}
          className="w-full rounded bg-red-600 py-2 text-white disabled:opacity-50"
        >
          Cerrar caja
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Verificación manual**

```bash
pnpm dev
```

En `/admin/productos`: crear una categoría directamente en Prisma Studio (no hay UI de categorías en este alcance — es un catálogo pequeño y estable, se gestiona a mano en Fase 1), crear 2-3 productos, confirmar que aparecen en la tabla y que uno con `stockActual < stockMinimo` se resalta. Usar el formulario de "Movimiento de stock" para registrar una entrada y confirmar que el stock del producto sube; registrar un ajuste negativo y confirmar que baja. En `/admin/caja`: abrir caja con un monto inicial, ir a `/pos` y hacer una venta en efectivo, volver a `/admin/caja`, registrar un egreso, y cerrar caja — confirmar que la diferencia mostrada coincide con el cálculo manual.

- [ ] **Step 7: Commit**

```bash
git add src/app/admin src/features/productos/components src/features/caja/components
git commit -m "feat: admin UI for product catalog, stock movements and caja panel"
```

---

## Al terminar

Con las 14 tasks completas, el POS núcleo (Fase 1a) queda operativo end-to-end: login compartido por turno, catálogo con alertas de stock, venta directa, cuentas abiertas con pagos mixtos, y arqueo de caja diario — todo sobre Postgres/Neon con transacciones atómicas y cobertura de tests de integración en cada Server Action crítica.

La sub-fase 1b (resiliencia offline: Service Worker + cola en IndexedDB, ver `CONTEXT.md`) queda para un plan separado, a escribir una vez que el uso real del POS core confirme qué operaciones son las más urgentes de cubrir offline.
