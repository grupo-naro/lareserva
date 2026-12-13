-- CreateEnum
CREATE TYPE "OrigenReserva" AS ENUM ('interno', 'web');

-- AlterTable
ALTER TABLE "Reserva" ADD COLUMN     "origen" "OrigenReserva" NOT NULL DEFAULT 'interno',
ALTER COLUMN "usuarioCreacionId" DROP NOT NULL;
