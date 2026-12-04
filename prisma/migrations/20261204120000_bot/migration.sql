-- CreateEnum
CREATE TYPE "TipoMensajeBot" AS ENUM ('presentacion', 'derivacion', 'alquiler_cancha');

-- CreateTable
CREATE TABLE "MensajeBot" (
    "id" TEXT NOT NULL,
    "tipo" "TipoMensajeBot" NOT NULL,
    "titulo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MensajeBot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigBot" (
    "id" TEXT NOT NULL DEFAULT 'unica',
    "activo" BOOLEAN NOT NULL DEFAULT false,
    "modoPrueba" BOOLEAN NOT NULL DEFAULT true,
    "whatsappEncargado" TEXT,
    "horasSilencio" INTEGER NOT NULL DEFAULT 12,
    "numerosPrueba" TEXT[],
    "numerosExcluidos" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfigBot_pkey" PRIMARY KEY ("id")
);

-- Mensajes iniciales. Los de presentación son BORRADORES: el dueño los
-- reemplaza por los textos reales desde el panel (Bot → WhatsApp).
INSERT INTO "MensajeBot" ("id", "tipo", "titulo", "texto", "orden", "activo", "updatedAt") VALUES
  (gen_random_uuid()::text, 'derivacion', 'Derivación', 'Te vamos a derivar al área de reservas. En unos minutos te responden por acá para concretar la reserva. ¡Gracias!', 0, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'alquiler_cancha', 'Alquiler de cancha', '¡Hola! Te paso con el encargado para el alquiler de cancha, en un ratito te responde por acá.', 0, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'presentacion', 'Hidrogel', '[BORRADOR] Hidrogel: batallas por equipos con marcadoras de bolitas de gel. (Reemplazar por el mensaje real.)', 1, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'presentacion', 'Salón gaming', '[BORRADOR] Salón gaming: pantallas, consolas y pistolas de luz para jugar en grupo. (Reemplazar por el mensaje real.)', 2, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'presentacion', 'Fútbol', '[BORRADOR] Fútbol: cancha de césped sintético de 9 o tres de 6. (Reemplazar por el mensaje real.)', 3, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'presentacion', 'Pileta', '[BORRADOR] Pileta: disponible en la temporada de verano. (Reemplazar por el mensaje real.)', 4, true, CURRENT_TIMESTAMP);

INSERT INTO "ConfigBot" ("id", "updatedAt", "numerosPrueba", "numerosExcluidos") VALUES ('unica', CURRENT_TIMESTAMP, '{}', '{}')
ON CONFLICT ("id") DO NOTHING;
