-- AlterTable
ALTER TABLE "withdrawals" ADD COLUMN     "commission_ammount" DECIMAL(15,4) NOT NULL DEFAULT 0,
ADD COLUMN     "commission_percentage" DECIMAL(5,2) NOT NULL DEFAULT 0;
