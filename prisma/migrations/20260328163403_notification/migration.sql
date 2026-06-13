/*
  Warnings:

  - You are about to drop the column `entity_id` on the `notifications` table. All the data in the column will be lost.
  - You are about to drop the column `notification_event_id` on the `notifications` table. All the data in the column will be lost.
  - You are about to drop the `notification_events` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `notification_type` to the `notifications` table without a default value. This is not possible if the table is not empty.
  - Added the required column `reference_id` to the `notifications` table without a default value. This is not possible if the table is not empty.
  - Added the required column `reference_type` to the `notifications` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('CHAT_NEW_MESSAGE', 'CHAT_ORDER_MESSAGE', 'ORDER_REQUIREMENTS_SUBMITTED', 'ORDER_DELIVERY_SUBMITTED', 'ORDER_REVISION_REQUESTED', 'ORDER_DELIVERY_ACCEPTED', 'ORDER_TIME_EXTENSION_REQUESTED', 'ORDER_TIME_EXTENSION_RESPONDED', 'ORDER_EXTRA_SERVICE_OFFERED', 'ORDER_EXTRA_SERVICE_RESPONDED', 'ORDER_CANCEL_REQUESTED', 'ORDER_CANCEL_RESPONDED', 'ORDER_DISPUTE_ESCALATED', 'ORDER_TIP_CREATED', 'ACCOUNT_MEMBER_STATUS_UPDATED', 'SERVICE_MODERATION_DISABLED', 'SERVICE_MODERATION_ENABLED', 'SERVICE_MODERATION_WARNED', 'ADMIN_SERVICE_REPORT_CREATED');

-- CreateEnum
CREATE TYPE "NotificationReferenceType" AS ENUM ('ORDER', 'CONVERSATION', 'SERVICE', 'DISPUTE', 'REPORT', 'MESSAGE', 'USER', 'TIP', 'EXTENSION', 'OFFER');

-- DropForeignKey
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_notification_event_id_fkey";

-- AlterTable
ALTER TABLE "notifications" DROP COLUMN "entity_id",
DROP COLUMN "notification_event_id",
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "notification_type" "NotificationType" NOT NULL,
ADD COLUMN     "reference_id" TEXT NOT NULL,
ADD COLUMN     "reference_type" "NotificationReferenceType" NOT NULL,
ADD COLUMN     "text" TEXT,
ADD COLUMN     "title" TEXT;

-- DropTable
DROP TABLE "notification_events";

-- CreateIndex
CREATE INDEX "notifications_receiver_id_created_at_idx" ON "notifications"("receiver_id", "created_at");

-- CreateIndex
CREATE INDEX "notifications_receiver_id_read_at_idx" ON "notifications"("receiver_id", "read_at");

-- CreateIndex
CREATE INDEX "notifications_notification_type_idx" ON "notifications"("notification_type");

-- CreateIndex
CREATE INDEX "notifications_reference_type_reference_id_idx" ON "notifications"("reference_type", "reference_id");
