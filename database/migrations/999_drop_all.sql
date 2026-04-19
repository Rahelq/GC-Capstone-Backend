-- Drop all app tables for a full reset.
-- This file is intended to be used only by scripts/setupFresh.js.

DROP TABLE IF EXISTS admin_user_enforcement_actions CASCADE;
DROP TABLE IF EXISTS sensitive_access_audit_logs CASCADE;
DROP TABLE IF EXISTS sensitive_access_requests CASCADE;
DROP TABLE IF EXISTS nda_acceptances CASCADE;
DROP TABLE IF EXISTS startup_verification_documents CASCADE;
DROP TABLE IF EXISTS startup_onboarding_profiles CASCADE;
DROP TABLE IF EXISTS mentor_profiles CASCADE;
DROP TABLE IF EXISTS investor_profiles CASCADE;
DROP TABLE IF EXISTS startup_profiles CASCADE;
DROP TABLE IF EXISTS users CASCADE;
