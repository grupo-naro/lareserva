import Image from "next/image"
import Link from "next/link"
import { fuenteTexto, fuenteTitulos } from "../estilo"
import { linkWhatsapp } from "../whatsapp"
import { MENSAJE_WHATSAPP_GENERAL, NEGOCIO } from "../negocio"

// Marco común de las páginas públicas: tema oscuro, tipografías propias,
// header, footer y botón de WhatsApp siempre visible en el celular.
export function WebPublica({
  children,
  mensajeWhatsapp = MENSAJE_WHATSAPP_GENERAL,
}: {
  children: React.ReactNode
  mensajeWhatsapp?: string
}) {
  return (
    <div className={`${fuenteTitulos.variable} ${fuenteTexto.variable} min-h-screen bg-asfalto font-texto text-hueso`}>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-hueso focus:px-3 focus:py-2 focus:text-asfalto">
        Saltar al contenido
      </a>
      <header className="sticky top-0 z-40 border-b border-cubierta-borde/60 bg-asfalto/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="shrink-0" aria-label={`${NEGOCIO.nombre}, inicio`}>
            <Image src="/logo-blanco.png" alt={NEGOCIO.nombre} width={640} height={168} priority className="h-9 w-auto" />
          </Link>
          <nav aria-label="Secciones" className="hidden items-center gap-6 text-sm text-hueso-suave md:flex">
            <Link href="/reservar" className="font-semibold text-hueso hover:text-chaleco-texto">Reservar cancha</Link>
            <Link href="/#packs" className="hover:text-hueso">Packs</Link>
            <Link href="/#actividades" className="hover:text-hueso">Actividades</Link>
            <Link href="/#preguntas" className="hover:text-hueso">Preguntas</Link>
            <Link href="/#como-llegar" className="hover:text-hueso">Cómo llegar</Link>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <a
              href={NEGOCIO.instagram}
              target="_blank"
              rel="noopener"
              aria-label="Instagram de La Revancha"
              className="rounded-full p-2 text-hueso-suave transition-colors hover:text-hueso focus-visible:outline-2 focus-visible:outline-hueso"
            >
              <IconoInstagram />
            </a>
            <a
              href={NEGOCIO.facebook}
              target="_blank"
              rel="noopener"
              aria-label="Facebook de La Revancha"
              className="rounded-full p-2 text-hueso-suave transition-colors hover:text-hueso focus-visible:outline-2 focus-visible:outline-hueso"
            >
              <IconoFacebook />
            </a>
            <span className="ml-2 hidden md:block">
              <BotonWhatsapp mensaje={mensajeWhatsapp} tamano="chico" />
            </span>
          </div>
        </div>
      </header>

      <main id="contenido">{children}</main>

      <footer className="border-t border-cubierta-borde bg-cubierta">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
          <div>
            <Image src="/logo-blanco.png" alt={NEGOCIO.nombre} width={640} height={168} className="mb-3 h-10 w-auto" />
            <p className="text-sm text-hueso-suave">
              Cumpleaños, despedidas y eventos en {NEGOCIO.ubicacionTexto}.
            </p>
          </div>
          <div className="text-sm">
            <p className="mb-2 font-semibold">Contacto</p>
            <a href={linkWhatsapp(mensajeWhatsapp)} className="block text-hueso-suave hover:text-hueso">
              WhatsApp {NEGOCIO.whatsappVisible}
            </a>
            <a href={NEGOCIO.maps} target="_blank" rel="noopener" className="block text-hueso-suave hover:text-hueso">
              Ver en Google Maps
            </a>
          </div>
          <div className="text-sm">
            <p className="mb-2 font-semibold">Seguinos</p>
            <a href={NEGOCIO.instagram} target="_blank" rel="noopener" className="block text-hueso-suave hover:text-hueso">
              Instagram
            </a>
            <a href={NEGOCIO.facebook} target="_blank" rel="noopener" className="block text-hueso-suave hover:text-hueso">
              Facebook
            </a>
          </div>
        </div>
      </footer>

      <div className="fixed inset-x-4 bottom-4 z-40 md:hidden">
        <BotonWhatsapp mensaje={mensajeWhatsapp} tamano="grande" className="w-full justify-center shadow-lg shadow-black/40" />
      </div>
      <div className="h-20 md:hidden" aria-hidden />
    </div>
  )
}

function IconoInstagram() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
    </svg>
  )
}

function IconoFacebook() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-current">
      <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4a20 20 0 0 0-2.2-.1c-2.2 0-3.7 1.3-3.7 3.8v2.4H8.1v3h2.5V21h2.9Z" />
    </svg>
  )
}

function IconoWhatsapp() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-current">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.3-.2Z" />
    </svg>
  )
}

export function BotonWhatsapp({
  mensaje,
  tamano = "grande",
  texto = "Consultar por WhatsApp",
  className = "",
}: {
  mensaje: string
  tamano?: "chico" | "grande"
  texto?: string
  className?: string
}) {
  const medidas = tamano === "chico" ? "px-4 py-2 text-sm" : "px-6 py-3.5 text-base"
  return (
    <a
      href={linkWhatsapp(mensaje)}
      target="_blank"
      rel="noopener"
      className={`inline-flex items-center gap-2 rounded-full bg-whatsapp font-semibold text-asfalto transition-colors hover:bg-[#3be07a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hueso ${medidas} ${className}`}
    >
      <IconoWhatsapp />
      {texto}
    </a>
  )
}
