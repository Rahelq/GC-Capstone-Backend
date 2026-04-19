-- Core schema for StartupConnect backend

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(50) NOT NULL,
    preferred_language VARCHAR(50) NOT NULL,
    password VARCHAR(255) NOT NULL,
    terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    privacy_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    blocked_reason TEXT,
    blocked_at TIMESTAMPTZ,
    role VARCHAR(20) NOT NULL CHECK (role IN ('startup', 'investor', 'mentor', 'admin')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS startup_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    startup_name VARCHAR(180) NOT NULL,
    description TEXT,
    category VARCHAR(120),
    funding_goal NUMERIC(14,2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS investor_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    company_name VARCHAR(180) NOT NULL,
    investment_range VARCHAR(120) NOT NULL,
    interests TEXT NOT NULL,
    location VARCHAR(180) NOT NULL,
    investor_type VARCHAR(80) NOT NULL,
    verification_tier VARCHAR(20) NOT NULL DEFAULT 'basic_verified' CHECK (verification_tier IN ('basic_verified', 'full_verified')),
    verification_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mentor_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    expertise TEXT NOT NULL,
    experience_years INTEGER NOT NULL,
    specialization_tags TEXT NOT NULL,
    availability VARCHAR(120) NOT NULL,
    verification_tier VARCHAR(20) NOT NULL DEFAULT 'basic_verified' CHECK (verification_tier IN ('basic_verified', 'full_verified')),
    supporting_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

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
