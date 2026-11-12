import { linkWhatsapp } from "@/features/landing/whatsapp"
import { MENSAJE_WHATSAPP_GENERAL, NEGOCIO } from "@/features/landing/negocio"

// Provisoria: la landing completa llega en la tarea 6 del plan.
export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold">{NEGOCIO.nombre}</h1>
      <a href={linkWhatsapp(MENSAJE_WHATSAPP_GENERAL)} className="rounded-full bg-green-500 px-5 py-3 font-semibold text-white">
        Consultar por WhatsApp
      </a>
    </main>
  )
}
