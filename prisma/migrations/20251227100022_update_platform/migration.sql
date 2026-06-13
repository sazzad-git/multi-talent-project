-- AlterTable
ALTER TABLE "platform_fees" ADD COLUMN     "auto_payout" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "clearance_time" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "platform_fee" DECIMAL(65,30) NOT NULL DEFAULT 0,
ADD COLUMN     "refund_time" INTEGER NOT NULL DEFAULT 0;
