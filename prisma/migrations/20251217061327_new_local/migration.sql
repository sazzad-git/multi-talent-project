/*
  Warnings:

  - The `member_status` column on the `users` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "users" DROP COLUMN "member_status",
ADD COLUMN     "member_status" "MemberStatus";
