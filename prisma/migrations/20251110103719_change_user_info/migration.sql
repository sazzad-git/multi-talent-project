/*
  Warnings:

  - You are about to drop the column `total_paid` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "users" DROP COLUMN "total_paid",
ADD COLUMN     "buyer_average_rating" DOUBLE PRECISION DEFAULT 0;
