ALTER TABLE "individual_registrations" ADD COLUMN IF NOT EXISTS "safe_environment_cert_url" TEXT;
ALTER TABLE "individual_registrations" ADD COLUMN IF NOT EXISTS "safe_environment_cert_uploaded_at" TIMESTAMPTZ(6);
