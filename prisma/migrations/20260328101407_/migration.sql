/*
  Warnings:

  - You are about to drop the column `artist_refund_amount` on the `order_disputes` table. All the data in the column will be lost.
  - You are about to drop the column `musician_refund_amount` on the `order_disputes` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "order_disputes" DROP COLUMN "artist_refund_amount",
DROP COLUMN "musician_refund_amount",
ADD COLUMN     "buyer_refund_amount" DECIMAL(15,2),
ADD COLUMN     "seller_refund_amount" DECIMAL(15,2);
