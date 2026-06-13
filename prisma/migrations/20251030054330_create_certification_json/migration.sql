/*
  Warnings:

  - You are about to drop the column `Experience` on the `users` table. All the data in the column will be lost.
  - You are about to drop the `certificates` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "certificates" DROP CONSTRAINT "certificates_user_id_fkey";

-- AlterTable
ALTER TABLE "users" DROP COLUMN "Experience",
ADD COLUMN     "certificates" JSONB DEFAULT '[]',
ADD COLUMN     "experience" TEXT;

-- DropTable
DROP TABLE "certificates";
