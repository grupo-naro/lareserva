import { AppShell } from "@/features/shell/AppShell"
import { getConfigBot, listMensajesBot } from "@/features/bot/service"
import { MensajesBot } from "@/features/bot/components/MensajesBot"
import { ConfigBotForm } from "@/features/bot/components/ConfigBotForm"

export default async function AdminBotPage() {
  const [mensajes, config] = await Promise.all([listMensajesBot(), getConfigBot()])
  return (
    <AppShell requireRole="admin">
      <h1 className="mb-1 text-xl font-semibold tracking-tight text-ink">Bot de WhatsApp</h1>
      <p className="mb-6 text-sm text-ink-muted">
        Atiende las consultas por eventos: manda los mensajes de presentación, responde dudas con lo cargado en la web y, cuando
        el cliente quiere reservar, lo deriva al encargado con un informe.
      </p>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <MensajesBot mensajes={mensajes} />
        <section>
          <h2 className="mb-3 text-lg font-semibold text-ink">Configuración</h2>
          <ConfigBotForm config={config} />
        </section>
      </div>
    </AppShell>
  )
}
