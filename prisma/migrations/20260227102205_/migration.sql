-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "net_amount" DECIMAL(15,2) DEFAULT 0,
ADD COLUMN     "stripe_fee" DECIMAL(15,2) DEFAULT 0;
