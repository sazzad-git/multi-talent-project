-- AlterEnum
ALTER TYPE "MessageType" ADD VALUE 'TIP';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "platform_fee" DOUBLE PRECISION NOT NULL DEFAULT 20;

-- CreateTable
CREATE TABLE "platform_fees" (
    "id" TEXT NOT NULL,
    "artist_platform_fee" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "musician_platform_fee" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "minimum_withdrawal_amount" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_fees_pkey" PRIMARY KEY ("id")
);
