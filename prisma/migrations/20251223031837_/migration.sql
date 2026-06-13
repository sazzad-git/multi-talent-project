/*
  Warnings:

  - A unique constraint covering the columns `[user_id,service_id]` on the table `reported_services` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "reported_services_user_id_service_id_key" ON "reported_services"("user_id", "service_id");
