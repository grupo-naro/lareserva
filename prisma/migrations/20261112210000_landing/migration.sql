-- CreateTable
CREATE TABLE "Actividad" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcionCorta" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "edadMinima" INTEGER,
    "reglas" TEXT[],
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Actividad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pack" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "detalles" TEXT[],
    "fotoPortada" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackItem" (
    "id" TEXT NOT NULL,
    "packId" TEXT NOT NULL,
    "actividadId" TEXT NOT NULL,
    "horas" DOUBLE PRECISION,
    "etiqueta" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PackItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Actividad_slug_key" ON "Actividad"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Pack_slug_key" ON "Pack"("slug");

-- CreateIndex
CREATE INDEX "PackItem_packId_idx" ON "PackItem"("packId");

-- AddForeignKey
ALTER TABLE "PackItem" ADD CONSTRAINT "PackItem_packId_fkey" FOREIGN KEY ("packId") REFERENCES "Pack"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackItem" ADD CONSTRAINT "PackItem_actividadId_fkey" FOREIGN KEY ("actividadId") REFERENCES "Actividad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Actividades iniciales de la web pública. Textos genéricos: sin edad mínima
-- ni reglas (no se publican datos que el dueño no confirmó).
INSERT INTO "Actividad" ("id", "slug", "nombre", "descripcionCorta", "descripcion", "edadMinima", "reglas", "orden", "activa", "updatedAt") VALUES
  (gen_random_uuid()::text, 'hidrogel', 'Hidrogel', 'Batallas por equipos con pistolas de bolitas de gel.', 'Un campo con trincheras y obstáculos para jugar por equipos con marcadoras de hidrogel: adrenalina sin dolor y sin manchas.', NULL, '{}', 1, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'zona-gamer', 'Zona Gamer', 'Juegos de pantalla con pistolas de luz y consolas.', 'Un salón con pantallas, consolas y pistolas de luz para jugar en grupo.', NULL, '{}', 2, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'futbol', 'Fútbol', 'Cancha de césped sintético de 9, o tres de 6.', 'Cancha de césped sintético que se usa entera como fútbol 9 o dividida en tres canchas de fútbol 6.', NULL, '{}', 3, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'voley-playa', 'Vóley playa', 'Cancha de arena para armar partidos.', 'Cancha de vóley con arena para jugar descalzos.', NULL, '{}', 4, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'minigolf', 'Minigolf', 'Recorrido de minigolf para todas las edades.', 'Un recorrido de minigolf al aire libre para jugar en familia o con amigos.', NULL, '{}', 5, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'quincho', 'Quincho', 'Quincho al aire libre para comer y festejar.', 'Quincho con techo de paja, mesas y parrilla para la comida y la torta.', NULL, '{}', 6, true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'pileta', 'Pileta', 'Pileta para los días de calor (temporada de verano).', 'Pileta al aire libre disponible en la temporada de verano.', NULL, '{}', 7, true, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;
