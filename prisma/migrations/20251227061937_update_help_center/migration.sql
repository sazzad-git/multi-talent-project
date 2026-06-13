/*
  Warnings:

  - You are about to drop the column `description` on the `help_centers` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "category_help_center" AS ENUM ('Account_Settings_And_Security', 'Orders_and_Disputes', 'Payments_and_Earnings', 'Dispute_Resolution', 'Policies_and_Support');

-- CreateEnum
CREATE TYPE "visibility_help_center" AS ENUM ('public', 'musician', 'artist', 'admin');

-- CreateEnum
CREATE TYPE "status_help_center" AS ENUM ('published', 'draft');

-- AlterTable
ALTER TABLE "help_centers" DROP COLUMN "description",
ADD COLUMN     "category" "category_help_center" NOT NULL DEFAULT 'Account_Settings_And_Security',
ADD COLUMN     "content" TEXT,
ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "popular" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "short_description" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "status" "status_help_center" NOT NULL DEFAULT 'draft',
ADD COLUMN     "tags" TEXT[],
ADD COLUMN     "visibility" "visibility_help_center" NOT NULL DEFAULT 'public';
