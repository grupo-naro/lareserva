"use client"

import { useRouter } from "next/navigation"

export function SelectorFecha({ fecha, basePath = "/agenda" }: { fecha: string; basePath?: string }) {
  const router = useRouter()
  return (
    <input
      type="date"
      value={fecha}
      onChange={(e) => {
        if (e.target.value) router.push(`${basePath}?fecha=${e.target.value}`)
      }}
      className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink outline-none focus:border-action"
    />
  )
}
