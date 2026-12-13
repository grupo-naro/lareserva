import type { Metadata } from "next"
import Link from "next/link"
import { getConfigCanchas } from "@/features/canchas/config"
import { diasReservables, horariosLibres } from "@/features/canchas/disponibilidad"
import { ReservaWeb } from "@/features/canchas/components/ReservaWeb"
import { WebPublica } from "@/features/landing/components/WebPublica"
import { FOTO_OG } from "@/features/landing/fotos"

const DESCRIPCION =
  "Reservá online tu cancha de fútbol 6 o fútbol 9 en La Revancha Club House, Mariano Acosta, Merlo. Elegí día y horario, dejá tu nombre y teléfono, y listo."

export const metadata: Metadata = {
  title: "Alquiler de cancha de fútbol en Mariano Acosta, Merlo",
  description: DESCRIPCION,
  alternates: { canonical: "/reservar" },
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "La Revancha Club House",
    title: "Reservá tu cancha en La Revancha Club House",
    description: DESCRIPCION,
    url: "/reservar",
    images: [{ url: FOTO_OG.src, width: FOTO_OG.ancho, height: FOTO_OG.alto, alt: FOTO_OG.alt }],
  },
}

const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"]

function etiquetaDia(ymd: string, i: number): string {
  if (i === 0) return "Hoy"
  if (i === 1) return "Mañana"
  const [a, m, d] = ymd.split("-").map(Number)
  const fecha = new Date(a, m - 1, d)
  return `${DIAS_CORTOS[fecha.getDay()]} ${d}`
}

type Props = { searchParams: Promise<{ dia?: string | string[] }> }

export default async function ReservarPage({ searchParams }: Props) {
  const { dia } = await searchParams
  const config = await getConfigCanchas()
  const dias = diasReservables(new Date(), config.horaCierre)
  const fecha = typeof dia === "string" && dias.includes(dia) ? dia : dias[0]
  const canchas = await horariosLibres(fecha)

  return (
    <WebPublica mensajeWhatsapp="Hola! Quiero consultar por el alquiler de una cancha">
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 md:py-14">
        <h1 className="font-titulos text-5xl font-black uppercase leading-[0.9] tracking-tight sm:text-6xl">
          Reservá tu cancha
        </h1>
        <p className="mt-3 max-w-xl text-hueso/85">
          Fútbol 6 o fútbol 9, turnos de una hora. Elegí el día y el horario, dejá tu nombre y teléfono, y la cancha
          queda reservada.
        </p>

        <nav aria-label="Día" className="-mx-4 mt-8 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          <ul className="flex gap-2 pb-2">
            {dias.map((d, i) => {
              const activo = d === fecha
              return (
                <li key={d} className="shrink-0">
                  <Link
                    href={`/reservar?dia=${d}`}
                    scroll={false}
                    aria-current={activo ? "date" : undefined}
                    className={`block rounded-full border px-4 py-2 text-sm font-semibold capitalize transition-colors ${
                      activo
                        ? "border-chaleco bg-chaleco text-asfalto"
                        : "border-cubierta-borde bg-cubierta text-hueso-suave hover:border-hueso/40 hover:text-hueso"
                    }`}
                  >
                    {etiquetaDia(d, i)}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <ReservaWeb key={fecha} canchas={canchas} />
      </section>
    </WebPublica>
  )
}
