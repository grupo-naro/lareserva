export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="max-w-sm rounded-xl border border-line bg-surface p-8 text-center">
        <p className="mb-1 text-sm font-bold tracking-tight text-ink">LA REVANCHA</p>
        <h1 className="mb-2 text-lg font-semibold text-ink">Sin conexión</h1>
        <p className="text-sm text-ink-muted">
          Esta pantalla todavía no se cargó ninguna vez en este dispositivo, así que no hay una
          versión guardada para mostrar. Reconectate a internet y volvé a intentar.
        </p>
      </div>
    </div>
  )
}
