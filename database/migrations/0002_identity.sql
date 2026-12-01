SET LOCAL ROLE case_diary_owner;

CREATE TABLE app.users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_provider text NOT NULL CHECK (btrim(auth_provider) <> ''),
    auth_subject text NOT NULL CHECK (btrim(auth_subject) <> ''),
    email text NOT NULL CHECK (btrim(email) <> '' AND position('@' IN email) > 1),
    email_verified_at timestamptz,
    display_name text NOT NULL CHECK (btrim(display_name) <> ''),
    phone text,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    locale text NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'bn')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_provider_subject_key UNIQUE (auth_provider, auth_subject)
);
CREATE INDEX users_email_idx ON app.users (lower(email));
COMMENT ON TABLE app.users IS 'Global application identities mapped to an external authentication subject. Passwords and provider secrets are never stored here.';
COMMENT ON COLUMN app.users.email_verified_at IS 'Trusted identity-provider evidence used when accepting invitations; ordinary users cannot set this field.';

CREATE TABLE app.user_preferences (
    user_id uuid PRIMARY KEY REFERENCES app.users (id) ON DELETE RESTRICT,
    timezone text NOT NULL DEFAULT 'Asia/Dhaka' CHECK (btrim(timezone) <> ''),
    notification_preferences jsonb NOT NULL DEFAULT '{"hearings":true,"tasks":true,"updates":true}'::jsonb,
    CONSTRAINT user_preferences_notification_object CHECK (
        jsonb_typeof(notification_preferences) = 'object'
        AND (NOT notification_preferences ? 'hearings' OR jsonb_typeof(notification_preferences -> 'hearings') = 'boolean')
        AND (NOT notification_preferences ? 'tasks' OR jsonb_typeof(notification_preferences -> 'tasks') = 'boolean')
        AND (NOT notification_preferences ? 'updates' OR jsonb_typeof(notification_preferences -> 'updates') = 'boolean')
    )
);
COMMENT ON TABLE app.user_preferences IS 'Private per-user timezone and notification preferences, independent of workspace membership.';

CREATE TABLE app.advocate_profiles (
    user_id uuid PRIMARY KEY REFERENCES app.users (id) ON DELETE RESTRICT,
    enrollment text,
    association text,
    location text,
    verification text NOT NULL DEFAULT 'incomplete' CHECK (verification IN ('incomplete', 'pending', 'verified', 'rejected')),
    bonus_eligible boolean NOT NULL DEFAULT false
);
COMMENT ON TABLE app.advocate_profiles IS 'Advocate enrollment profile. Verification and bonus eligibility are service-controlled decisions, not self-assertions.';

CREATE TABLE app.profile_assets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    kind text NOT NULL CHECK (kind IN ('image', 'proof')),
    object_key text NOT NULL UNIQUE CHECK (btrim(object_key) <> ''),
    mime text NOT NULL,
    size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
    sha256 bytea NOT NULL CHECK (octet_length(sha256) = 32),
    scan_status text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending', 'clean', 'rejected')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT profile_assets_kind_mime CHECK (
        (kind = 'image' AND mime IN ('image/jpeg', 'image/png'))
        OR (kind = 'proof' AND mime IN ('image/jpeg', 'image/png', 'application/pdf'))
    )
);
CREATE INDEX profile_assets_user_kind_idx ON app.profile_assets (user_id, kind, created_at DESC);
CREATE INDEX profile_assets_pending_scan_idx ON app.profile_assets (created_at, id) WHERE scan_status = 'pending';
COMMENT ON TABLE app.profile_assets IS 'Private profile image and enrollment evidence objects; object keys are not public URLs, and unscanned objects remain quarantined.';

CREATE TABLE app.workspaces (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (btrim(name) <> ''),
    kind text NOT NULL CHECK (kind IN ('advocate', 'personal')),
    timezone text NOT NULL DEFAULT 'Asia/Dhaka' CHECK (btrim(timezone) <> ''),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deletion_pending')),
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);
CREATE INDEX workspaces_created_by_idx ON app.workspaces (created_by);
COMMENT ON TABLE app.workspaces IS 'Tenant boundary for owned cases, memberships, billing and lifecycle policy. Soft deletion never cascades into case history.';

CREATE TABLE app.workspace_memberships (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    user_id uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    role text NOT NULL CHECK (role IN ('owner', 'admin', 'advocate', 'assistant', 'viewer', 'client')),
    case_scope text NOT NULL DEFAULT 'all' CHECK (case_scope IN ('all', 'assigned')),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id),
    CONSTRAINT workspace_memberships_owner_scope CHECK (role <> 'owner' OR case_scope = 'all'),
    CONSTRAINT workspace_memberships_client_scope CHECK (role <> 'client' OR case_scope = 'assigned')
);
CREATE INDEX workspace_memberships_user_idx ON app.workspace_memberships (user_id, workspace_id);
CREATE INDEX workspace_memberships_active_idx ON app.workspace_memberships (workspace_id, role, user_id) WHERE status = 'active';
COMMENT ON TABLE app.workspace_memberships IS 'User roles and all-case/assigned-case scope within one tenant. Owner count and membership quotas are transactional workflow invariants.';

CREATE TABLE app.invitations (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    email text NOT NULL CHECK (btrim(email) <> '' AND position('@' IN email) > 1),
    role text NOT NULL CHECK (role IN ('admin', 'advocate', 'assistant', 'viewer', 'client')),
    case_scope text NOT NULL DEFAULT 'all' CHECK (case_scope IN ('all', 'assigned')),
    token_hash bytea NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    expires_at timestamptz NOT NULL,
    accepted_at timestamptz,
    revoked_at timestamptz,
    invited_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, id),
    CONSTRAINT invitations_expiry_order CHECK (expires_at > created_at),
    CONSTRAINT invitations_single_resolution CHECK (accepted_at IS NULL OR revoked_at IS NULL),
    CONSTRAINT invitations_client_scope CHECK (role <> 'client' OR case_scope = 'assigned')
);
CREATE UNIQUE INDEX invitations_pending_email_key ON app.invitations (workspace_id, lower(email)) WHERE accepted_at IS NULL AND revoked_at IS NULL;
CREATE INDEX invitations_invited_by_idx ON app.invitations (invited_by);
CREATE INDEX invitations_pending_expiry_idx ON app.invitations (expires_at) WHERE accepted_at IS NULL AND revoked_at IS NULL;
COMMENT ON TABLE app.invitations IS 'One-time workspace invitations with only a SHA-256 token digest persisted. Revoke an expired pending invitation before replacing it.';

CREATE TABLE app.courts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE CHECK (btrim(code) <> ''),
    district text NOT NULL CHECK (btrim(district) <> ''),
    active boolean NOT NULL DEFAULT true
);
CREATE INDEX courts_district_idx ON app.courts (district) WHERE active;
COMMENT ON TABLE app.courts IS 'Curated global court directory. No unverified court records are seeded by migrations.';

CREATE TABLE app.court_translations (
    court_id uuid NOT NULL REFERENCES app.courts (id) ON DELETE RESTRICT,
    locale text NOT NULL CHECK (locale IN ('en', 'bn')),
    name text NOT NULL CHECK (btrim(name) <> ''),
    PRIMARY KEY (court_id, locale)
);
CREATE INDEX court_translations_name_search_idx ON app.court_translations USING gin (name extensions.gin_trgm_ops);
COMMENT ON TABLE app.court_translations IS 'English and Bangla display names for the curated court directory.';
