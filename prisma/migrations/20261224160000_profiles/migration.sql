BEGIN;
-- AlterTable
ALTER TABLE "businesses" ADD COLUMN     "home_visits" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "favorites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "business_id" UUID,
    "employee_id" UUID,
    "service_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_photos" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "employee_id" UUID,
    "kind" VARCHAR(10) NOT NULL,
    "caption" VARCHAR(100) NOT NULL,
    "image" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "favorites_user_id_business_id_key" ON "favorites"("user_id", "business_id");

-- CreateIndex
CREATE UNIQUE INDEX "favorites_user_id_employee_id_key" ON "favorites"("user_id", "employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "favorites_user_id_service_id_key" ON "favorites"("user_id", "service_id");

-- CreateIndex
CREATE INDEX "profile_photos_business_id_kind_idx" ON "profile_photos"("business_id", "kind");

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_photos" ADD CONSTRAINT "profile_photos_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_photos" ADD CONSTRAINT "profile_photos_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE favorites ADD CONSTRAINT favorite_one_target CHECK (num_nonnulls(business_id, employee_id, service_id) = 1);
ALTER TABLE profile_photos ADD CONSTRAINT photo_kind CHECK (
  (kind = 'PORTRAIT' AND employee_id IS NOT NULL) OR kind = 'WORK' OR (kind = 'SHOP' AND employee_id IS NULL)
);
CREATE UNIQUE INDEX one_portrait ON profile_photos(employee_id) WHERE kind='PORTRAIT';
ALTER TABLE appointments ADD COLUMN visit_address VARCHAR(300);
ALTER TABLE appointment_deposits ADD COLUMN visit_address VARCHAR(300);
COMMIT;
