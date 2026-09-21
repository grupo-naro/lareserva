import { redirect } from "next/navigation"
import Image from "next/image"
import { auth } from "@/features/auth/auth"
import { CambiarPasswordForm } from "./CambiarPasswordForm"

export default async function CambiarPasswordPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-8">
        <Image
          src="/logo.png"
          alt="La Revancha"
          width={192}
          height={64}
          priority
          className="mx-auto mb-4 h-16 w-auto"
        />
        <h1 className="mb-1 text-center text-sm font-semibold text-ink">Elegí tu contraseña</h1>
        <p className="mb-6 text-center text-sm text-ink-muted">
          Tenés que definir una contraseña propia antes de continuar.
        </p>
        <CambiarPasswordForm />
      </div>
    </div>
  )
}
