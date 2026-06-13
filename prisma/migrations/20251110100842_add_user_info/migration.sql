-- AlterTable
ALTER TABLE "users" ADD COLUMN     "buyer_completed_order" INTEGER DEFAULT 0,
ADD COLUMN     "cancelled_by_service_owner" INTEGER DEFAULT 0,
ADD COLUMN     "total_paid" INTEGER DEFAULT 0;
