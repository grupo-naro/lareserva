-- CreateEnum
CREATE TYPE "OrigenReserva" AS ENUM ('interno', 'web');

-- DropForeignKey
ALTER TABLE "Reserva" DROP CONSTRAINT "Reserva_usuarioCreacionId_fkey";

-- AlterTable
ALTER TABLE "Reserva" ADD COLUMN     "origen" "OrigenReserva" NOT NULL DEFAULT 'interno',
ALTER COLUMN "usuarioCreacionId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Reserva" ADD CONSTRAINT "Reserva_usuarioCreacionId_fkey" FOREIGN KEY ("usuarioCreacionId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
