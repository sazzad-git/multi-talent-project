/*
  Warnings:

  - You are about to drop the `accepted_extra_services` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "ExtraServiceStatus" AS ENUM ('pending', 'accepted', 'rejected', 'withdrawn');

-- DropForeignKey
ALTER TABLE "accepted_extra_services" DROP CONSTRAINT "accepted_extra_services_order_id_fkey";

-- DropTable
DROP TABLE "accepted_extra_services";

-- CreateTable
CREATE TABLE "extra_service_offers" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "order_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "status" "ExtraServiceStatus" NOT NULL DEFAULT 'pending',
    "message_id" TEXT,

    CONSTRAINT "extra_service_offers_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "extra_service_offers" ADD CONSTRAINT "extra_service_offers_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
