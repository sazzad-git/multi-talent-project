-- CreateEnum
CREATE TYPE "ConversationType" AS ENUM ('inbox', 'order_page');

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "type" "ConversationType" NOT NULL DEFAULT 'inbox';
