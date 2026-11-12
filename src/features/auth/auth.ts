import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { esRutaPublica } from "./rutas-publicas"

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
        if (!usuario || !usuario.activo) return null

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
    // Without this, `auth` used as proxy (src/proxy.ts) defaults `authorized`
    // to `true` for every request and never redirects unauthenticated users
    // to /login — confirmed by reading next-auth's handleAuth() source
    // (node_modules/next-auth/lib/index.js): `authorized` only comes from
    // this callback, otherwise it stays `true`. Required for route
    // protection, which is this task's stated purpose.
    // La web pública (landing, packs, SEO) no pide login; el resto sí.
    authorized({ auth, request }) {
      return esRutaPublica(request.nextUrl.pathname) || !!auth?.user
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
