-- AlterTable
ALTER TABLE "users" ADD COLUMN     "active_orders" INTEGER DEFAULT 0,
ADD COLUMN     "cancelled" INTEGER DEFAULT 0,
ADD COLUMN     "delivered" INTEGER DEFAULT 0,
ADD COLUMN     "late" INTEGER DEFAULT 0;
