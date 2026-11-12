import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { armarDetallePack, getPackActivoPorSlug, listPacksActivos } from "@/features/landing/service"
import { getFoto, FOTO_HERO } from "@/features/landing/fotos"
import { colorDe } from "@/features/landing/estilo"
import { mensajeWhatsappPack, siteUrl } from "@/features/landing/negocio"
import { BotonWhatsapp, WebPublica } from "@/features/landing/components/WebPublica"
import { JsonLd, JsonLdNegocio } from "@/features/landing/components/JsonLdNegocio"
import { ChipsIncluye, PreguntasFrecuentes, Ubicacion } from "@/features/landing/components/Secciones"

type Props = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const packs = await listPacksActivos()
  return packs.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const pack = await getPackActivoPorSlug(slug)
  if (!pack) return {}
  const actividades = pack.items.map((i) => i.actividad.nombre.toLowerCase()).join(", ")
  const descripcion = `${pack.nombre} en La Revancha Club House: ${actividades}. ${pack.descripcion}`.slice(0, 160)
  const foto = getFoto(pack.fotoPortada) ?? FOTO_HERO
  return {
    title: `${pack.nombre} en Mariano Acosta, Merlo`,
    description: descripcion,
    alternates: { canonical: `/packs/${pack.slug}` },
    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: "La Revancha Club House",
      title: pack.nombre,
      description: descripcion,
      url: `/packs/${pack.slug}`,
      images: [{ url: foto.src, width: foto.ancho, height: foto.alto, alt: foto.alt }],
    },
    twitter: { card: "summary_large_image" },
  }
}

export default async function PackPage({ params }: Props) {
  const { slug } = await params
  const [pack, todos] = await Promise.all([getPackActivoPorSlug(slug), listPacksActivos()])
  if (!pack) notFound()

  const { incluye, reglas } = armarDetallePack(pack)
  const foto = getFoto(pack.fotoPortada) ?? FOTO_HERO
  const mensaje = mensajeWhatsappPack(pack.nombre)
  const otros = todos.filter((p) => p.id !== pack.id)

  return (
    <WebPublica mensajeWhatsapp={mensaje}>
      <JsonLdNegocio />
      <JsonLd
        datos={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Inicio", item: `${siteUrl()}/` },
            { "@type": "ListItem", position: 2, name: "Packs", item: `${siteUrl()}/#packs` },
            { "@type": "ListItem", position: 3, name: pack.nombre, item: `${siteUrl()}/packs/${pack.slug}` },
          ],
        }}
      />

      <section className="relative isolate overflow-hidden">
        <Image src={foto.src} alt={foto.alt} fill priority sizes="100vw" className="-z-10 object-cover opacity-45" />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-asfalto via-asfalto/70 to-asfalto/30" />
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-20 sm:px-6 sm:pt-28">
          <nav aria-label="Ubicación en el sitio" className="mb-6 text-sm text-hueso-suave">
            <Link href="/" className="hover:text-hueso">Inicio</Link>
            <span aria-hidden> / </span>
            <Link href="/#packs" className="hover:text-hueso">Packs</Link>
          </nav>
          <h1 className="font-titulos text-[clamp(3rem,8vw,6rem)] font-black uppercase leading-[0.88] tracking-tight">
            {pack.nombre}
          </h1>
          {pack.descripcion && <p className="mt-5 max-w-2xl text-lg text-hueso/90">{pack.descripcion}</p>}
          <div className="mt-6">
            <ChipsIncluye pack={pack} />
          </div>
          <div className="mt-8">
            <BotonWhatsapp mensaje={mensaje} texto="Consultar este pack" />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
        <section aria-labelledby="que-incluye">
          <h2 id="que-incluye" className="mb-5 font-titulos text-4xl font-black uppercase">Qué incluye</h2>
          <ul className="divide-y divide-cubierta-borde border-y border-cubierta-borde">
            {incluye.map((item, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 py-4">
                <span className="flex items-center gap-3 text-lg font-semibold">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: colorDe(pack.items[i].actividad.slug) }} aria-hidden />
                  {item.nombre}
                </span>
                {item.duracion && <span className="text-hueso-suave">{item.duracion}</span>}
              </li>
            ))}
          </ul>
          {pack.detalles.length > 0 && (
            <ul className="mt-6 space-y-2">
              {pack.detalles.map((d) => (
                <li key={d} className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chaleco" aria-hidden />
                  {d}
                </li>
              ))}
            </ul>
          )}
        </section>

        {reglas.length > 0 && (
          <section aria-labelledby="reglas">
            <h2 id="reglas" className="mb-5 font-titulos text-4xl font-black uppercase">Reglas y requisitos</h2>
            <div className="space-y-4">
              {reglas.map((r) => (
                <div key={r.actividad} className="rounded-2xl border border-cubierta-borde bg-cubierta p-5">
                  <h3 className="text-lg font-semibold">{r.actividad}</h3>
                  {r.edadMinima !== null && <p className="mt-1 text-chaleco-texto">Desde {r.edadMinima} años</p>}
                  {r.reglas.length > 0 && (
                    <ul className="mt-3 space-y-1.5 text-hueso/85">
                      {r.reglas.map((regla) => (
                        <li key={regla} className="flex gap-3">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-hueso-suave" aria-hidden />
                          {regla}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <PreguntasFrecuentes titulo="Dudas frecuentes" />

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="rounded-3xl bg-chaleco px-6 py-10 text-asfalto sm:px-10">
          <p className="font-titulos text-4xl font-black uppercase leading-none">¿Te sirve el {pack.nombre}?</p>
          <p className="mt-3 max-w-xl text-asfalto">Escribinos con la fecha y la cantidad de personas y te pasamos el presupuesto.</p>
          <BotonWhatsapp mensaje={mensaje} texto="Consultar este pack" className="mt-6 bg-asfalto text-hueso hover:bg-cubierta" />
        </div>
      </section>

      {otros.length > 0 && (
        <section aria-labelledby="otros-packs" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <h2 id="otros-packs" className="mb-5 font-titulos text-3xl font-black uppercase">Otros packs</h2>
          <ul className="flex flex-wrap gap-3">
            {otros.map((p) => (
              <li key={p.id}>
                <Link href={`/packs/${p.slug}`} className="block rounded-full border border-cubierta-borde px-5 py-2.5 font-semibold hover:border-chaleco">
                  {p.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Ubicacion />
    </WebPublica>
  )
}
