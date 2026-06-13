/*
  Warnings:

  - You are about to drop the column `audio_demo` on the `comments` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "comments" DROP COLUMN "audio_demo",
ADD COLUMN     "dislike" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "file_name" TEXT,
ADD COLUMN     "like" BOOLEAN NOT NULL DEFAULT false;
