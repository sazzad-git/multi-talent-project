-- AlterTable
ALTER TABLE "services" ADD COLUMN     "disable" BOOLEAN DEFAULT false,
ADD COLUMN     "warn" BOOLEAN DEFAULT false;
