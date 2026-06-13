/*
  Warnings:

  - A unique constraint covering the columns `[request_id]` on the table `withdrawals` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "withdrawals" ADD COLUMN     "request_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "withdrawals_request_id_key" ON "withdrawals"("request_id");
