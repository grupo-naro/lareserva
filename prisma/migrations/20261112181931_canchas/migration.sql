-- CreateEnum
CREATE TYPE "TipoCancha" AS ENUM ('seis', 'nueve');

-- CreateEnum
CREATE TYPE "TipoReserva" AS ENUM ('comun', 'alquiler_cancha');

-- AlterTable
ALTER TABLE "Espacio" ADD COLUMN     "tipoCancha" "TipoCancha";

-- AlterTable
ALTER TABLE "Reserva" ADD COLUMN     "precioCentavos" INTEGER,
ADD COLUMN     "tipo" "TipoReserva" NOT NULL DEFAULT 'comun';

-- CreateTable
CREATE TABLE "PagoReserva" (
    "id" TEXT NOT NULL,
    "reservaId" TEXT NOT NULL,
    "medioPago" "MedioPago" NOT NULL,
    "montoCentavos" INTEGER NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "cajaTurnoId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PagoReserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfigCanchas" (
    "id" TEXT NOT NULL DEFAULT 'unica',
    "precioSeisCentavos" INTEGER NOT NULL DEFAULT 0,
    "precioNueveCentavos" INTEGER NOT NULL DEFAULT 0,
    "senaSugeridaCentavos" INTEGER NOT NULL DEFAULT 0,
    "horaApertura" INTEGER NOT NULL DEFAULT 9,
    "horaCierre" INTEGER NOT NULL DEFAULT 24,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfigCanchas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PagoReserva_reservaId_idx" ON "PagoReserva"("reservaId");

-- CreateIndex
CREATE INDEX "PagoReserva_cajaTurnoId_idx" ON "PagoReserva"("cajaTurnoId");

-- CreateIndex
CREATE INDEX "Reserva_tipo_fechaInicio_idx" ON "Reserva"("tipo", "fechaInicio");

-- AddForeignKey
ALTER TABLE "PagoReserva" ADD CONSTRAINT "PagoReserva_reservaId_fkey" FOREIGN KEY ("reservaId") REFERENCES "Reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PagoReserva" ADD CONSTRAINT "PagoReserva_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PagoReserva" ADD CONSTRAINT "PagoReserva_cajaTurnoId_fkey" FOREIGN KEY ("cajaTurnoId") REFERENCES "CajaTurno"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Data migration: canchas de fútbol
DO $$
DECLARE
  n_futbol INTEGER;
BEGIN
  SELECT count(*) INTO n_futbol FROM "Espacio"
    WHERE lower(btrim("nombre")) IN ('fútbol', 'futbol');

  IF n_futbol > 1 THEN
    RAISE EXCEPTION 'Hay % espacios llamados "Fútbol"; la migración de canchas necesita que una persona decida cuál pasa a ser la Cancha 9 (renombrar o desactivar los demás) antes de volver a correrla', n_futbol;
  ELSIF n_futbol = 1 THEN
    UPDATE "Espacio"
      SET "nombre" = 'Cancha 9', "tipoCancha" = 'nueve'
      WHERE lower(btrim("nombre")) IN ('fútbol', 'futbol');
  ELSE
    RAISE WARNING 'No se encontró un espacio "Fútbol"; se crea Cancha 9 nueva y no se migran reservas';
    INSERT INTO "Espacio" ("id", "nombre", "activo", "orden", "tipoCancha", "createdAt")
      VALUES (gen_random_uuid()::text, 'Cancha 9', true, 100, 'nueve', CURRENT_TIMESTAMP);
  END IF;

  INSERT INTO "Espacio" ("id", "nombre", "activo", "orden", "tipoCancha", "createdAt") VALUES
    (gen_random_uuid()::text, 'Cancha 6A', true, 101, 'seis', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'Cancha 6B', true, 102, 'seis', CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'Cancha 6C', true, 103, 'seis', CURRENT_TIMESTAMP);

  INSERT INTO "ConfigCanchas" ("id", "updatedAt") VALUES ('unica', CURRENT_TIMESTAMP)
    ON CONFLICT ("id") DO NOTHING;
END $$;
