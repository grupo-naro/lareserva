import Image from "next/image"
import Link from "next/link"
import type { Actividad } from "@prisma/client"
import { FOTO_HERO, fotosDe, getFoto, type Foto } from "../fotos"
import { colorDe } from "../estilo"
import { NEGOCIO, MENSAJE_WHATSAPP_GENERAL } from "../negocio"
import { PREGUNTAS_GENERALES } from "../faq"
import { armarDetallePack, type PackConItems, type ActividadSlug } from "../service"
import { BotonWhatsapp } from "./WebPublica"

const CONTENEDOR = "mx-auto max-w-6xl px-4 sm:px-6"
const TITULO_SECCION = "font-titulos text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-5xl"

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className={`${CONTENEDOR} grid items-stretch gap-0 md:grid-cols-[1.1fr_1fr]`}>
        <div className="relative z-10 flex flex-col justify-center py-12 md:py-20 md:pr-8">
          <h1 className="font-titulos text-[clamp(3.2rem,9vw,6.5rem)] font-black uppercase leading-[0.86] tracking-tight">
            Cumpleaños
            <br />y eventos
            <span className="mt-2 block text-[0.42em] leading-tight text-hueso-suave">en Mariano Acosta, Merlo</span>
          </h1>
          <p className="mt-6 max-w-md text-lg text-hueso/85">
            Hidrogel, zona gamer, fútbol, vóley, minigolf, quincho y pileta en un solo lugar. Armamos el pack para tu
            cumple, tu despedida o tu grupo.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <BotonWhatsapp mensaje={MENSAJE_WHATSAPP_GENERAL} />
            <Link href="#packs" className="rounded-full border border-hueso/30 px-6 py-3.5 font-semibold hover:border-hueso">
              Ver los packs
            </Link>
          </div>
        </div>
        <div className="relative -mx-4 h-104 sm:-mx-6 md:mx-0 md:h-auto md:min-h-152">
          <Image
            src={FOTO_HERO.src}
            alt={FOTO_HERO.alt}
            fill
            priority
            sizes="(min-width: 768px) 45vw, 100vw"
            className="object-cover object-[center_40%] md:rounded-b-4xl"
          />
          <div className="absolute inset-y-0 left-0 hidden w-24 bg-linear-to-r from-asfalto to-transparent md:block" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-asfalto to-transparent md:hidden" />
        </div>
      </div>
    </section>
  )
}

const OCASIONES = [
  { nombre: "Cumpleaños", texto: "De chicos, de adolescentes y de grandes." },
  { nombre: "Despedidas de año", texto: "Del colegio, del club o del trabajo." },
  { nombre: "Eventos de empresa", texto: "Una jornada distinta para el equipo." },
  { nombre: "Salidas de grupo", texto: "Amigos, primos, el equipo del barrio." },
]

export function IdealPara() {
  return (
    <section aria-labelledby="ideal-para" className="border-y border-cubierta-borde bg-cubierta">
      <div className={`${CONTENEDOR} py-10`}>
        <h2 id="ideal-para" className="sr-only">Ideal para</h2>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {OCASIONES.map((o) => (
            <li key={o.nombre}>
              <p className="font-titulos text-2xl font-bold uppercase">{o.nombre}</p>
              <p className="text-sm text-hueso-suave">{o.texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function ReservaCancha() {
  return (
    <section id="reservar" aria-labelledby="reservar-titulo" className="scroll-mt-20">
      <div className={`${CONTENEDOR} py-14`}>
        <div className="flex flex-col gap-6 rounded-3xl bg-chaleco px-6 py-10 text-asfalto sm:px-10 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="reservar-titulo" className={TITULO_SECCION}>
              Reservá tu cancha
            </h2>
            <p className="mt-3 max-w-lg text-lg">
              Fútbol 6 o fútbol 9, turnos de una hora. Elegí día y horario y reservalo online en un minuto.
            </p>
          </div>
          <Link
            href="/reservar"
            className="shrink-0 self-start rounded-full bg-asfalto px-7 py-4 font-semibold text-hueso hover:bg-cubierta md:self-auto"
          >
            Ver horarios
          </Link>
        </div>
      </div>
    </section>
  )
}

// En la grilla de 4 columnas, la primera tarjeta ocupa 2x2 y las 4 siguientes
// llenan el cuadrado de al lado; las que sobran se estiran para completar la
// última fila sin huecos.
function anchoEnEscritorio(i: number, total: number): string {
  if (i < 5) return ""
  const resto = total - 5
  if (resto === 1) return "lg:col-span-4"
  if (resto === 2) return "lg:col-span-2"
  if (resto === 3 && i === total - 1) return "lg:col-span-2"
  return ""
}

function TarjetaActividad({
  actividad,
  foto,
  grande,
  className = "",
}: {
  actividad: Actividad
  foto: Foto | undefined
  grande: boolean
  className?: string
}) {
  const color = colorDe(actividad.slug)
  return (
    <article
      className={`group relative flex min-h-56 flex-col justify-end overflow-hidden rounded-2xl bg-cubierta ${grande ? "sm:col-span-2 sm:row-span-2 sm:min-h-120" : ""} ${className}`}
    >
      {foto ? (
        <>
          <Image src={foto.src} alt={foto.alt} fill sizes={grande ? "(min-width: 640px) 60vw, 100vw" : "(min-width: 640px) 30vw, 100vw"} className="object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-asfalto via-asfalto/40 to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 75% 25%, ${color}55, transparent 60%)` }} aria-hidden>
          <span className="absolute right-6 top-4 font-titulos text-8xl font-black uppercase opacity-10">{actividad.nombre}</span>
        </div>
      )}
      <div className="relative p-5">
        <span className="mb-3 block h-1.5 w-12 rounded-full" style={{ backgroundColor: color }} aria-hidden />
        <h3 className={`font-titulos font-black uppercase leading-none ${grande ? "text-5xl" : "text-3xl"}`}>{actividad.nombre}</h3>
        <p className="mt-2 max-w-sm text-sm text-hueso/85">{grande ? actividad.descripcion : actividad.descripcionCorta}</p>
        {actividad.edadMinima !== null && <p className="mt-1 text-xs text-hueso-suave">Desde {actividad.edadMinima} años</p>}
      </div>
    </article>
  )
}

export function Actividades({ actividades }: { actividades: Actividad[] }) {
  return (
    <section id="actividades" aria-labelledby="titulo-actividades" className={`${CONTENEDOR} scroll-mt-20 py-16`}>
      <h2 id="titulo-actividades" className={`${TITULO_SECCION} mb-8`}>Qué hay para hacer</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {actividades.map((a, i) => (
          <TarjetaActividad
            key={a.id}
            actividad={a}
            foto={fotosDe(a.slug as ActividadSlug)[0]}
            grande={i === 0}
            className={anchoEnEscritorio(i, actividades.length)}
          />
        ))}
      </div>
    </section>
  )
}

export function ChipsIncluye({ pack }: { pack: PackConItems }) {
  const { incluye } = armarDetallePack(pack)
  return (
    <ul className="flex flex-wrap gap-2">
      {incluye.map((item, i) => (
        <li
          key={i}
          className="rounded-full border px-3 py-1 text-sm"
          style={{ borderColor: `${colorDe(pack.items[i].actividad.slug)}99` }}
        >
          {item.duracion && <span className="font-semibold">{item.duracion} </span>}
          {item.nombre}
        </li>
      ))}
    </ul>
  )
}

export function Packs({ packs }: { packs: PackConItems[] }) {
  return (
    <section id="packs" aria-labelledby="titulo-packs" className="scroll-mt-20 bg-cubierta py-16">
      <div className={CONTENEDOR}>
        <h2 id="titulo-packs" className={`${TITULO_SECCION} mb-3`}>Packs para tu evento</h2>
        <p className="mb-8 max-w-xl text-hueso-suave">
          Combinaciones listas para festejar. Entrá a cada una para ver qué incluye, las reglas y las edades.
        </p>
        {packs.length === 0 ? (
          <div className="rounded-2xl border border-cubierta-borde p-8">
            <p className="mb-4 text-lg">Estamos armando los packs de la temporada. Contanos qué querés festejar y te armamos una propuesta.</p>
            <BotonWhatsapp mensaje={MENSAJE_WHATSAPP_GENERAL} />
          </div>
        ) : (
          <ul className="space-y-5">
            {packs.map((pack) => {
              const foto = getFoto(pack.fotoPortada)
              return (
                <li key={pack.id}>
                  <Link
                    href={`/packs/${pack.slug}`}
                    className="group grid overflow-hidden rounded-2xl border border-cubierta-borde bg-asfalto transition-colors hover:border-chaleco focus-visible:outline-2 focus-visible:outline-chaleco sm:grid-cols-[16rem_1fr]"
                  >
                    <div className="relative h-48 sm:h-full">
                      {foto && <Image src={foto.src} alt={foto.alt} fill sizes="(min-width: 640px) 16rem, 100vw" className="object-cover" />}
                    </div>
                    <div className="flex flex-col gap-4 p-6">
                      <h3 className="font-titulos text-4xl font-black uppercase leading-none">{pack.nombre}</h3>
                      {pack.descripcion && <p className="max-w-2xl text-hueso/85">{pack.descripcion}</p>}
                      <ChipsIncluye pack={pack} />
                      <span className="mt-auto text-sm font-semibold text-chaleco-texto group-hover:underline">Ver el pack completo</span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

const GALERIA = [
  "hidrogel-grupo-adolescentes",
  "futbol-grupo-arco",
  "zona-gamer-pantalla",
  "hidrogel-grupo-familia",
  "voley-playa-grupo",
  "quincho",
  "hidrogel-grupo-mixto",
  "pileta",
]

export function Galeria() {
  const fotos = GALERIA.map((c) => getFoto(c)).filter((f): f is Foto => !!f)
  return (
    <section aria-labelledby="titulo-galeria" className="py-16">
      <div className={CONTENEDOR}>
        <h2 id="titulo-galeria" className={`${TITULO_SECCION} mb-8`}>Así se vive</h2>
      </div>
      <ul className="flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:px-6 lg:px-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">
        {fotos.map((f) => (
          <li key={f.clave} className="relative h-80 shrink-0 snap-start overflow-hidden rounded-2xl" style={{ aspectRatio: `${f.ancho} / ${f.alto}` }}>
            <Image src={f.src} alt={f.alt} fill sizes="40vw" className="object-cover" />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function PreguntasFrecuentes({ titulo = "Preguntas frecuentes" }: { titulo?: string }) {
  return (
    <section id="preguntas" aria-labelledby="titulo-preguntas" className={`${CONTENEDOR} scroll-mt-20 py-16`}>
      <h2 id="titulo-preguntas" className={`${TITULO_SECCION} mb-8`}>{titulo}</h2>
      <div className="max-w-3xl divide-y divide-cubierta-borde border-y border-cubierta-borde">
        {PREGUNTAS_GENERALES.map((p) => (
          <details key={p.pregunta} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
              {p.pregunta}
              <span className="text-2xl text-chaleco transition-transform group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <p className="mt-3 max-w-2xl text-hueso/85">{p.respuesta}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export function Ubicacion() {
  return (
    <section id="como-llegar" aria-labelledby="titulo-ubicacion" className="scroll-mt-20 bg-cubierta py-16">
      <div className={`${CONTENEDOR} grid gap-8 md:grid-cols-[1fr_1.4fr]`}>
        <div>
          <h2 id="titulo-ubicacion" className={`${TITULO_SECCION} mb-4`}>Cómo llegar</h2>
          <p className="mb-2 text-lg">{NEGOCIO.ubicacionTexto}</p>
          <p className="mb-6 text-hueso-suave">A minutos de {NEGOCIO.zonas}.</p>
          <div className="flex flex-wrap gap-3">
            <a href={NEGOCIO.maps} target="_blank" rel="noopener" className="rounded-full border border-hueso/30 px-6 py-3 font-semibold hover:border-hueso">
              Abrir en Google Maps
            </a>
            <BotonWhatsapp mensaje={MENSAJE_WHATSAPP_GENERAL} texto="Escribinos" />
          </div>
        </div>
        <iframe
          title={`Mapa de ${NEGOCIO.nombre}`}
          src={`https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s${NEGOCIO.lat},${NEGOCIO.lng}!6i15`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-80 w-full rounded-2xl border-0 grayscale-30"
        />
      </div>
    </section>
  )
}
