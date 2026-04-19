-- Expand investor onboarding to support the frontend multi-step registration flow.

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS preferred_startup_stage VARCHAR(120) NOT NULL DEFAULT 'unspecified';

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS location_preference VARCHAR(180) NOT NULL DEFAULT 'unspecified';

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS website_or_linkedin VARCHAR(255);

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS professional_bio TEXT;

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS personal_verification_documents JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS institutional_verification_documents JSONB NOT NULL DEFAULT '[]'::jsonb;
