-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('Warn', 'Suspend', 'Ban');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "member_status" "MessageStatus";
