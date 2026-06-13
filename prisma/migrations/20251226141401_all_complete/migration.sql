/*
  Warnings:

  - You are about to drop the column `balance` on the `wallets` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "wallets" DROP COLUMN "balance",
ADD COLUMN     "available_for_withdraw" DECIMAL(15,4) DEFAULT 0,
ADD COLUMN     "pending_clearance" DECIMAL(15,4) DEFAULT 0,
ADD COLUMN     "total_earnings" DECIMAL(15,4) DEFAULT 0,
ADD COLUMN     "total_withdrawal" DECIMAL(15,4) DEFAULT 0;
