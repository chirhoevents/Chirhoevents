-- Let staff and vendor Safe Environment certificates go through the same review
-- as chaperone certificates: one row per upload in safe_environment_certificates.
--
-- Safe to run more than once. The column changes are also applied by
-- `prisma db push` during the build; the backfill at the bottom is NOT, so run
-- this file once after deploying:
--
--   npx prisma db execute --file prisma/migrations/add_staff_vendor_certificate_review.sql --schema prisma/schema.prisma

BEGIN;

ALTER TABLE "safe_environment_certificates"
  ALTER COLUMN "participant_id" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "staff_registration_id" UUID,
  ADD COLUMN IF NOT EXISTS "vendor_registration_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'safe_environment_certificates_staff_registration_id_fkey') THEN
    ALTER TABLE "safe_environment_certificates"
      ADD CONSTRAINT "safe_environment_certificates_staff_registration_id_fkey"
      FOREIGN KEY ("staff_registration_id") REFERENCES "staff_registrations"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'safe_environment_certificates_vendor_registration_id_fkey') THEN
    ALTER TABLE "safe_environment_certificates"
      ADD CONSTRAINT "safe_environment_certificates_vendor_registration_id_fkey"
      FOREIGN KEY ("vendor_registration_id") REFERENCES "vendor_registrations"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_cert_staff" ON "safe_environment_certificates"("staff_registration_id");
CREATE INDEX IF NOT EXISTS "idx_cert_vendor" ON "safe_environment_certificates"("vendor_registration_id");

-- Backfill: every staff or vendor certificate already on file becomes a row
-- waiting for review. Rows that already exist are left alone.
INSERT INTO "safe_environment_certificates"
  ("id", "staff_registration_id", "liability_form_id", "organization_id", "file_url", "uploaded_by_user_id", "uploaded_at", "status")
SELECT gen_random_uuid(), s."id", s."liability_form_id", s."organization_id", s."safe_environment_cert_url",
       u."id", COALESCE(s."safe_environment_cert_uploaded_at", s."updated_at"), 'pending'
FROM "staff_registrations" s
LEFT JOIN "users" u ON u."id" = s."safe_environment_cert_uploaded_by_id"
WHERE COALESCE(s."safe_environment_cert_url", '') <> ''
  AND NOT EXISTS (SELECT 1 FROM "safe_environment_certificates" c WHERE c."staff_registration_id" = s."id");

INSERT INTO "safe_environment_certificates"
  ("id", "vendor_registration_id", "liability_form_id", "organization_id", "file_url", "uploaded_by_user_id", "uploaded_at", "status")
SELECT gen_random_uuid(), v."id", v."liability_form_id", v."organization_id", v."safe_environment_cert_url",
       u."id", COALESCE(v."safe_environment_cert_uploaded_at", v."updated_at"), 'pending'
FROM "vendor_registrations" v
LEFT JOIN "users" u ON u."id" = v."safe_environment_cert_uploaded_by_id"
WHERE COALESCE(v."safe_environment_cert_url", '') <> ''
  AND NOT EXISTS (SELECT 1 FROM "safe_environment_certificates" c WHERE c."vendor_registration_id" = v."id");

COMMIT;
