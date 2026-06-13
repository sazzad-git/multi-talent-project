-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('PENDING', 'ACCEPTED_BY_OPPONENT', 'REJECTED_BY_OPPONENT', 'ESCALATED_TO_ADMIN', 'RESOLVED_BY_ADMIN');

-- CreateTable
CREATE TABLE "order_disputes" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "status" "DisputeStatus" NOT NULL DEFAULT 'PENDING',
    "order_id" TEXT NOT NULL,
    "requested_by_id" TEXT NOT NULL,

    CONSTRAINT "order_disputes_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "order_disputes" ADD CONSTRAINT "order_disputes_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_disputes" ADD CONSTRAINT "order_disputes_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
