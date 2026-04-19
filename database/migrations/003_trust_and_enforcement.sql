-- Add trust and enforcement capabilities.

ALTER TABLE users
ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS blocked_reason TEXT;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ;

ALTER TABLE investor_profiles
ADD COLUMN IF NOT EXISTS verification_tier VARCHAR(20) NOT NULL DEFAULT 'basic_verified'
CHECK (verification_tier IN ('basic_verified', 'full_verified'));

ALTER TABLE mentor_profiles
ADD COLUMN IF NOT EXISTS verification_tier VARCHAR(20) NOT NULL DEFAULT 'basic_verified'
CHECK (verification_tier IN ('basic_verified', 'full_verified'));

CREATE TABLE IF NOT EXISTS nda_acceptances (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    startup_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nda_version VARCHAR(30) NOT NULL,
    document_scope VARCHAR(60) NOT NULL DEFAULT 'sensitive_documents',
    accepted_ip VARCHAR(80),
    accepted_user_agent TEXT,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, startup_user_id, nda_version)
);

CREATE TABLE IF NOT EXISTS sensitive_access_requests (
    id SERIAL PRIMARY KEY,
    startup_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requester_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requester_role VARCHAR(20) NOT NULL CHECK (requester_role IN ('investor', 'mentor')),
    document_type VARCHAR(60) NOT NULL,
    purpose TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'revoked')),
    review_note TEXT,
    reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sensitive_access_audit_logs (
    id SERIAL PRIMARY KEY,
    startup_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(20),
    request_id INTEGER REFERENCES sensitive_access_requests(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    document_type VARCHAR(60),
    ip_address VARCHAR(80),
    user_agent TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_user_enforcement_actions (
    id SERIAL PRIMARY KEY,
    target_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    admin_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_type VARCHAR(30) NOT NULL CHECK (action_type IN ('warning', 'block', 'unblock', 'content_remove')),
    channel VARCHAR(20) NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'both')),
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nda_acceptances_user_startup ON nda_acceptances(user_id, startup_user_id);
CREATE INDEX IF NOT EXISTS idx_sensitive_access_requests_startup ON sensitive_access_requests(startup_user_id, status);
CREATE INDEX IF NOT EXISTS idx_sensitive_access_requests_requester ON sensitive_access_requests(requester_user_id, status);
CREATE INDEX IF NOT EXISTS idx_sensitive_access_audit_logs_startup ON sensitive_access_audit_logs(startup_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_enforcement_target ON admin_user_enforcement_actions(target_user_id, created_at DESC);
