-- CreateEnum
CREATE TYPE "ClearanceStatus" AS ENUM ('pending', 'processing', 'released');

-- AlterTable
ALTER TABLE "orders"
ADD COLUMN "clearance_status" "ClearanceStatus" NOT NULL DEFAULT 'pending';
