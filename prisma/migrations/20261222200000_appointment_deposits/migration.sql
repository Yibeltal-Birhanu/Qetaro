-- CreateTable
CREATE TABLE "appointment_deposits" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "service_id" UUID NOT NULL,
    "appointment_id" UUID,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paid_at" TIMESTAMPTZ(6),
    "total" DECIMAL(12,2) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "CheckoutStatus" NOT NULL DEFAULT 'PENDING',
    "review" BOOLEAN NOT NULL DEFAULT false,
    "reference" TEXT,
    "checkout_url" TEXT,
    "request_key" TEXT NOT NULL,
    "customer_note" TEXT,

    CONSTRAINT "appointment_deposits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "appointment_deposits_appointment_id_key" ON "appointment_deposits"("appointment_id");

-- CreateIndex
CREATE UNIQUE INDEX "appointment_deposits_reference_key" ON "appointment_deposits"("reference");

-- CreateIndex
CREATE INDEX "appointment_deposits_employee_id_status_expires_at_idx" ON "appointment_deposits"("employee_id", "status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "appointment_deposits_customer_id_request_key_key" ON "appointment_deposits"("customer_id", "request_key");

-- AddForeignKey
ALTER TABLE "appointment_deposits" ADD CONSTRAINT "appointment_deposits_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
