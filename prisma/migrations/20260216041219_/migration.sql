-- AlterTable
ALTER TABLE "platform_wallet" ADD COLUMN     "available_for_withdraw" DECIMAL(15,4) NOT NULL DEFAULT 0,
ADD COLUMN     "pending_earnings" DECIMAL(15,4) NOT NULL DEFAULT 0,
ADD COLUMN     "total_withdrawals" DECIMAL(15,4) NOT NULL DEFAULT 0;
