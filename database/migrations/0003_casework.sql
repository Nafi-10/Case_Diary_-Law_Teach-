SET LOCAL ROLE case_diary_owner;

CREATE TABLE app.parties (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    display_name text NOT NULL CHECK (btrim(display_name) <> ''),
    kind text NOT NULL DEFAULT 'person' CHECK (kind IN ('person', 'organization')),
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    PRIMARY KEY (workspace_id, id)
);
CREATE INDEX parties_created_by_idx ON app.parties (created_by);
CREATE INDEX parties_name_search_idx ON app.parties USING gin (display_name extensions.gin_trgm_ops) WHERE deleted_at IS NULL;
COMMENT ON TABLE app.parties IS 'Workspace-owned people and organizations. Case-party snapshots preserve the case record when directory names change.';

CREATE TABLE app.party_contacts (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    party_id uuid NOT NULL,
    kind text NOT NULL CHECK (kind IN ('email', 'phone', 'address')),
    value text NOT NULL CHECK (btrim(value) <> ''),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, party_id) REFERENCES app.parties (workspace_id, id) ON DELETE RESTRICT
);
CREATE INDEX party_contacts_party_idx ON app.party_contacts (workspace_id, party_id);
COMMENT ON TABLE app.party_contacts IS 'Private tenant contact details. An external case grant does not disclose the party address book.';

CREATE TABLE app.cases (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_number text NOT NULL CHECK (btrim(case_number) <> ''),
    normalized_case_number text CHECK (normalized_case_number IS NULL OR btrim(normalized_case_number) <> ''),
    court_id uuid REFERENCES app.courts (id) ON DELETE RESTRICT,
    case_type text NOT NULL DEFAULT 'other' CHECK (case_type IN ('civil', 'criminal', 'family', 'labour', 'commercial', 'other')),
    filing_date date,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'closed', 'archived')),
    title text NOT NULL DEFAULT '',
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    PRIMARY KEY (workspace_id, id)
);
CREATE INDEX cases_court_idx ON app.cases (court_id);
CREATE INDEX cases_created_by_idx ON app.cases (created_by);
CREATE INDEX cases_workspace_status_idx ON app.cases (workspace_id, status, updated_at DESC, id) WHERE deleted_at IS NULL;
CREATE INDEX cases_active_quota_idx ON app.cases (workspace_id, id) WHERE deleted_at IS NULL AND status IN ('active', 'pending');
CREATE INDEX cases_normalized_number_idx ON app.cases (workspace_id, normalized_case_number) WHERE normalized_case_number IS NOT NULL;
CREATE INDEX cases_number_search_idx ON app.cases USING gin (case_number extensions.gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX cases_title_search_idx ON app.cases USING gin (title extensions.gin_trgm_ops) WHERE deleted_at IS NULL;
COMMENT ON TABLE app.cases IS 'One owning tenant per case. Raw case numbers are preserved and deliberately have no assumed global or court-level uniqueness.';
COMMENT ON COLUMN app.cases.version IS 'Optimistic concurrency revision. Updates must provide exactly the prior version plus one; a database trigger rejects conflicting revisions.';

CREATE TABLE app.case_parties (
    workspace_id uuid NOT NULL,
    case_id uuid NOT NULL,
    party_id uuid NOT NULL,
    role text NOT NULL CHECK (btrim(role) <> ''),
    name_snapshot text NOT NULL CHECK (btrim(name_snapshot) <> ''),
    PRIMARY KEY (workspace_id, case_id, party_id, role),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (workspace_id, party_id) REFERENCES app.parties (workspace_id, id) ON DELETE RESTRICT
);
CREATE INDEX case_parties_party_idx ON app.case_parties (workspace_id, party_id);
CREATE INDEX case_parties_name_search_idx ON app.case_parties USING gin (name_snapshot extensions.gin_trgm_ops);
COMMENT ON TABLE app.case_parties IS 'Tenant-safe case participants with case-specific role labels and a retained display-name snapshot.';

CREATE TABLE app.case_assignments (
    workspace_id uuid NOT NULL,
    case_id uuid NOT NULL,
    user_id uuid NOT NULL,
    access_level text NOT NULL DEFAULT 'read' CHECK (access_level IN ('read', 'edit')),
    assigned_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, case_id, user_id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (workspace_id, user_id) REFERENCES app.workspace_memberships (workspace_id, user_id) ON DELETE RESTRICT
);
CREATE INDEX case_assignments_member_idx ON app.case_assignments (workspace_id, user_id, case_id);
CREATE INDEX case_assignments_assigned_by_idx ON app.case_assignments (assigned_by);
COMMENT ON TABLE app.case_assignments IS 'Per-case assignments to members of the owning workspace; role and assignment access must both permit an operation.';

CREATE TABLE app.invitation_cases (
    workspace_id uuid NOT NULL,
    invitation_id uuid NOT NULL,
    case_id uuid NOT NULL,
    PRIMARY KEY (workspace_id, invitation_id, case_id),
    FOREIGN KEY (workspace_id, invitation_id) REFERENCES app.invitations (workspace_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT
);
CREATE INDEX invitation_cases_case_idx ON app.invitation_cases (workspace_id, case_id);
COMMENT ON TABLE app.invitation_cases IS 'Same-tenant cases requested by an assigned-scope invitation, converted into assignments on acceptance.';

CREATE TABLE app.case_access_grants (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid NOT NULL,
    grantee_workspace_id uuid NOT NULL,
    grantee_user_id uuid NOT NULL,
    permission text NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
    can_download boolean NOT NULL DEFAULT false,
    expires_at timestamptz,
    revoked_at timestamptz,
    granted_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (grantee_workspace_id, grantee_user_id) REFERENCES app.workspace_memberships (workspace_id, user_id) ON DELETE RESTRICT,
    CONSTRAINT case_access_grants_external_recipient CHECK (grantee_workspace_id <> workspace_id),
    CONSTRAINT case_access_grants_expiry_order CHECK (expires_at IS NULL OR expires_at > created_at)
);
CREATE UNIQUE INDEX case_access_grants_unrevoked_key ON app.case_access_grants (workspace_id, case_id, grantee_workspace_id, grantee_user_id) WHERE revoked_at IS NULL;
CREATE INDEX case_access_grants_case_idx ON app.case_access_grants (workspace_id, case_id);
CREATE INDEX case_access_grants_recipient_idx ON app.case_access_grants (grantee_workspace_id, grantee_user_id, workspace_id, case_id) WHERE revoked_at IS NULL;
CREATE INDEX case_access_grants_recipient_fk_idx ON app.case_access_grants (grantee_workspace_id, grantee_user_id);
CREATE INDEX case_access_grants_granted_by_idx ON app.case_access_grants (granted_by);
COMMENT ON TABLE app.case_access_grants IS 'Explicit cross-workspace sharing to a particular recipient membership. Expiry, revocation, classification and download rights are checked separately.';

CREATE TABLE app.hearings (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid NOT NULL,
    hearing_date date NOT NULL,
    hearing_time time,
    timezone text NOT NULL DEFAULT 'Asia/Dhaka' CHECK (btrim(timezone) <> ''),
    proceeding text NOT NULL DEFAULT '',
    outcome text,
    status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'held', 'cancelled')),
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT
);
CREATE INDEX hearings_case_date_idx ON app.hearings (workspace_id, case_id, hearing_date DESC, hearing_time, id);
CREATE INDEX hearings_calendar_idx ON app.hearings (workspace_id, hearing_date, hearing_time, id) WHERE status = 'scheduled';
CREATE INDEX hearings_created_by_idx ON app.hearings (created_by);
COMMENT ON TABLE app.hearings IS 'Scheduled and historical hearings, with a local court date/time and explicit timezone. Next hearing is derived from scheduled records.';

CREATE TABLE app.case_notes (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid NOT NULL,
    body text NOT NULL CHECK (btrim(body) <> ''),
    visibility text NOT NULL DEFAULT 'internal' CHECK (visibility IN ('internal', 'shared')),
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT
);
CREATE INDEX case_notes_case_idx ON app.case_notes (workspace_id, case_id, visibility, created_at DESC, id);
CREATE INDEX case_notes_created_by_idx ON app.case_notes (created_by);
COMMENT ON TABLE app.case_notes IS 'Versioned case narrative. Internal is the safe default and remains hidden from external case grantees.';

CREATE TABLE app.case_status_events (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid NOT NULL,
    from_status text CHECK (from_status IN ('active', 'pending', 'closed', 'archived')),
    to_status text NOT NULL CHECK (to_status IN ('active', 'pending', 'closed', 'archived')),
    actor_id uuid REFERENCES app.users (id) ON DELETE RESTRICT,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    CONSTRAINT case_status_events_transition CHECK (from_status IS NULL OR from_status <> to_status)
);
CREATE INDEX case_status_events_case_idx ON app.case_status_events (workspace_id, case_id, occurred_at DESC, id);
CREATE INDEX case_status_events_actor_idx ON app.case_status_events (actor_id);
COMMENT ON TABLE app.case_status_events IS 'Append-only status transition history written by checked workflows; null prior status records initial creation.';

CREATE TABLE app.tasks (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid,
    assignee_user_id uuid,
    title text NOT NULL CHECK (btrim(title) <> ''),
    description text NOT NULL DEFAULT '',
    priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
    due_date date,
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
    completed_at timestamptz,
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (workspace_id, assignee_user_id) REFERENCES app.workspace_memberships (workspace_id, user_id) ON DELETE RESTRICT,
    CONSTRAINT tasks_completion_state CHECK ((status = 'done') = (completed_at IS NOT NULL))
);
CREATE INDEX tasks_case_idx ON app.tasks (workspace_id, case_id);
CREATE INDEX tasks_assignee_idx ON app.tasks (workspace_id, assignee_user_id, status, due_date);
CREATE INDEX tasks_due_idx ON app.tasks (workspace_id, due_date, priority, id) WHERE status = 'open';
CREATE INDEX tasks_created_by_idx ON app.tasks (created_by);
COMMENT ON TABLE app.tasks IS 'Workspace or case-linked work items, optionally assigned to a member of the same tenant.';

CREATE TABLE app.reminders (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid,
    user_id uuid NOT NULL,
    title text NOT NULL CHECK (btrim(title) <> ''),
    scheduled_at timestamptz NOT NULL,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'cancelled')),
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    FOREIGN KEY (workspace_id, user_id) REFERENCES app.workspace_memberships (workspace_id, user_id) ON DELETE RESTRICT
);
CREATE INDEX reminders_case_idx ON app.reminders (workspace_id, case_id);
CREATE INDEX reminders_user_idx ON app.reminders (workspace_id, user_id, scheduled_at);
CREATE INDEX reminders_due_idx ON app.reminders (scheduled_at, workspace_id, id) WHERE status = 'pending';
CREATE INDEX reminders_created_by_idx ON app.reminders (created_by);
COMMENT ON TABLE app.reminders IS 'Member-owned reminders stored as absolute instants; delivery attempts are separate records.';

CREATE TABLE app.documents (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid,
    title text NOT NULL CHECK (btrim(title) <> ''),
    category text NOT NULL DEFAULT 'other' CHECK (btrim(category) <> ''),
    visibility text NOT NULL DEFAULT 'internal' CHECK (visibility IN ('internal', 'shared')),
    created_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT
);
CREATE INDEX documents_case_idx ON app.documents (workspace_id, case_id, visibility);
CREATE INDEX documents_recent_idx ON app.documents (workspace_id, updated_at DESC, id) WHERE deleted_at IS NULL;
CREATE INDEX documents_created_by_idx ON app.documents (created_by);
CREATE INDEX documents_title_search_idx ON app.documents USING gin (title extensions.gin_trgm_ops) WHERE deleted_at IS NULL;
COMMENT ON TABLE app.documents IS 'Logical document and access classification; immutable upload versions hold the private object references.';

CREATE TABLE app.document_versions (
    workspace_id uuid NOT NULL,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    document_id uuid NOT NULL,
    version_number integer NOT NULL CHECK (version_number > 0),
    object_key text NOT NULL UNIQUE CHECK (btrim(object_key) <> ''),
    size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
    mime text NOT NULL CHECK (mime IN ('application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png', 'text/plain')),
    sha256 bytea NOT NULL CHECK (octet_length(sha256) = 32),
    scan_status text NOT NULL DEFAULT 'pending' CHECK (scan_status IN ('pending', 'clean', 'rejected')),
    uploaded_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, id),
    CONSTRAINT document_versions_document_version_key UNIQUE (workspace_id, document_id, version_number),
    FOREIGN KEY (workspace_id, document_id) REFERENCES app.documents (workspace_id, id) ON DELETE RESTRICT
);
CREATE INDEX document_versions_uploaded_by_idx ON app.document_versions (uploaded_by);
CREATE INDEX document_versions_pending_scan_idx ON app.document_versions (created_at, workspace_id, id) WHERE scan_status = 'pending';
COMMENT ON TABLE app.document_versions IS 'Immutable file metadata with SHA-256 integrity, a 10 MiB ceiling and quarantine status. Clean status alone does not authorize a download.';
