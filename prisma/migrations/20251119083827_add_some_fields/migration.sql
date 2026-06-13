/*
  Warnings:

  - The values [ATTACHMENT] on the enum `MessageType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "MessageType_new" AS ENUM ('TEXT', 'REQUIREMENTS', 'DELIVERY', 'REVISION_REQUEST', 'DELIVERY_ACCEPTED', 'TIME_EXTENSION_REQUEST', 'TIME_EXTENSION_RESPONSE', 'EXTRA_SERVICE_OFFER', 'EXTRA_SERVICE_RESPONSE', 'ORDER_DISPUTE', 'ORDER_CANCEL_REQUEST', 'ORDER_CANCEL_RESPONSE');
ALTER TABLE "messages" ALTER COLUMN "message_type" DROP DEFAULT;
ALTER TABLE "messages" ALTER COLUMN "message_type" TYPE "MessageType_new" USING ("message_type"::text::"MessageType_new");
ALTER TYPE "MessageType" RENAME TO "MessageType_old";
ALTER TYPE "MessageType_new" RENAME TO "MessageType";
DROP TYPE "MessageType_old";
ALTER TABLE "messages" ALTER COLUMN "message_type" SET DEFAULT 'TEXT';
COMMIT;

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'disputed';
