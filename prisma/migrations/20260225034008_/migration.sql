/*
  Warnings:

  - You are about to drop the column `commission_ammount` on the `withdrawals` table. All the data in the column will be lost.
  - You are about to drop the column `commission_percentage` on the `withdrawals` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "withdrawals" DROP COLUMN "commission_ammount",
DROP COLUMN "commission_percentage";
