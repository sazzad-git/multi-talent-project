-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "has_previous_cancellation_attempt" BOOLEAN NOT NULL DEFAULT false;
