import { redirect } from "next/navigation"
import { auth } from "@/features/auth/auth"
import { prisma } from "@/lib/prisma"
import { OfflineBanner } from "./OfflineBanner"
import { TopBar } from "./TopBar"

export async function AppShell({
  children,
  requireRole,
}: {
  children: React.ReactNode
  requireRole?: "admin"
}) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  if (requireRole && session.user.rol !== requireRole) redirect("/admin")

  // Leído fresco de la DB (no del JWT) para que, apenas el usuario cambia su
  // contraseña, deje de rebotar acá en la misma sesión sin tener que
  // reloguearse.
  const usuario = await prisma.usuario.findUnique({
    where: { id: session.user.id },
    select: { debeCambiarPassword: true },
  })
  if (usuario?.debeCambiarPassword) redirect("/cambiar-password")

  return (
    <div className="min-h-screen bg-canvas">
      <OfflineBanner />
      <TopBar rol={session.user.rol} userName={session.user.name ?? session.user.email ?? ""} />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  )
}
