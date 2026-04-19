-- Run this file in PostgreSQL after your base users table exists.
-- Example:
-- psql -U postgres -d startupconnect -f database/migrations/001_startup_onboarding.sql

CREATE TABLE IF NOT EXISTS startup_onboarding_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    representative_name VARCHAR(150) NOT NULL,
    work_email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    preferred_language VARCHAR(50),
    startup_name VARCHAR(180) NOT NULL,
    sector VARCHAR(120) NOT NULL,
    tagline VARCHAR(220),
    startup_stage VARCHAR(80) NOT NULL,
    startup_type VARCHAR(80),
    year_founded INTEGER,
    region VARCHAR(120) NOT NULL,
    city VARCHAR(120) NOT NULL,
    team_members INTEGER,
    founder_role VARCHAR(120),
    website VARCHAR(255),
    social_links TEXT,
    short_description TEXT,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    privacy_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_verification_documents (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    document_type VARCHAR(60) NOT NULL,
    public_id VARCHAR(255) NOT NULL,
    url TEXT NOT NULL,
    resource_type VARCHAR(40),
    file_format VARCHAR(20),
    bytes INTEGER,
    original_filename VARCHAR(255),
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, document_type)
);

CREATE INDEX IF NOT EXISTS idx_startup_onboarding_profiles_user_id
ON startup_onboarding_profiles (user_id);

CREATE INDEX IF NOT EXISTS idx_startup_verification_documents_user_id
ON startup_verification_documents (user_id);
