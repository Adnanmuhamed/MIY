-- Email accounts get a password, and there is no sign-in with Apple
ALTER TABLE "users" ADD COLUMN "password_hash" TEXT;
DROP INDEX "users_apple_id_key";
ALTER TABLE "users" DROP COLUMN "apple_id";

-- Codes now go to emails and mobile numbers
ALTER TABLE "email_codes" RENAME TO "sign_in_codes";
ALTER TABLE "sign_in_codes" RENAME COLUMN "email" TO "sent_to";
ALTER TABLE "sign_in_codes" RENAME CONSTRAINT "email_codes_pkey" TO "sign_in_codes_pkey";
ALTER TABLE "sign_in_codes" RENAME CONSTRAINT "email_codes_household_id_fkey" TO "sign_in_codes_household_id_fkey";
ALTER INDEX "email_codes_email_created_at_idx" RENAME TO "sign_in_codes_sent_to_created_at_idx";
