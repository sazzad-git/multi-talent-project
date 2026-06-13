/*
  Warnings:

  - You are about to drop the `experiences` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "experiences" DROP CONSTRAINT "experiences_user_id_fkey";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "experience" JSONB DEFAULT '[]';

-- DropTable
DROP TABLE "experiences";
