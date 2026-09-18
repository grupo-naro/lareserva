"use client"

import { useOffline } from "next/offline"

export function OfflineBanner() {
  const isOffline = useOffline()

  if (!isOffline) return null

  return (
    <div
      role="status"
      className="border-b border-warn-border bg-warn-bg px-4 py-2 text-center text-sm font-medium text-warn-text"
    >
      Sin conexión. Lo que hagas se va a guardar solo cuando vuelva internet.
    </div>
  )
}
