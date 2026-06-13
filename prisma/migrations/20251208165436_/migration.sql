/*
  Warnings:

  - A unique constraint covering the columns `[service_id]` on the table `favorite_services` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[user_id]` on the table `favorite_services` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "favorite_services_service_id_key" ON "favorite_services"("service_id");

-- CreateIndex
CREATE UNIQUE INDEX "favorite_services_user_id_key" ON "favorite_services"("user_id");
