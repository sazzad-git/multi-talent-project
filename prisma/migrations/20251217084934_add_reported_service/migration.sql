-- CreateTable
CREATE TABLE "reported_services" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,
    "service_id" TEXT NOT NULL,
    "description" TEXT,
    "reason" TEXT,
    "status" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "reported_services_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "reported_services" ADD CONSTRAINT "reported_services_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reported_services" ADD CONSTRAINT "reported_services_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
