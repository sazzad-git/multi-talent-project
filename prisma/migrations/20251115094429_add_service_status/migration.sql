-- CreateEnum
CREATE TYPE "ServiceStatus" AS ENUM ('Active', 'Draft', 'Paused', 'Under_Review');

-- AlterTable
ALTER TABLE "services" ADD COLUMN     "status" "ServiceStatus" NOT NULL DEFAULT 'Draft';
