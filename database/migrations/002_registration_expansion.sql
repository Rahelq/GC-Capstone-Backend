-- Expand registration schema for all roles.

ALTER TABLE users
ADD COLUMN IF NOT EXISTS phone VARCHAR(50) NOT NULL DEFAULT 'N/A';

ALTER TABLE users
ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(50) NOT NULL DEFAULT 'English';

ALTER TABLE users
ADD COLUMN IF NOT EXISTS terms_accepted BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS privacy_accepted BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS location VARCHAR(180) NOT NULL DEFAULT 'unspecified';

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS investor_type VARCHAR(80) NOT NULL DEFAULT 'unspecified';

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS verification_documents JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE mentor_profiles
ADD COLUMN IF NOT EXISTS specialization_tags TEXT NOT NULL DEFAULT 'general';

ALTER TABLE mentor_profiles
ADD COLUMN IF NOT EXISTS availability VARCHAR(120) NOT NULL DEFAULT 'not specified';

ALTER TABLE mentor_profiles
ADD COLUMN IF NOT EXISTS supporting_documents JSONB NOT NULL DEFAULT '[]'::jsonb;
