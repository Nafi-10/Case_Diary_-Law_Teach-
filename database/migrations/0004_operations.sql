SET LOCAL ROLE case_diary_owner;

CREATE TABLE app.plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE CHECK (btrim(code) <> ''),
    kind text NOT NULL CHECK (kind IN ('advocate', 'personal')),
    name text NOT NULL CHECK (btrim(name) <> ''),
    active boolean NOT NULL DEFAULT true
);
CREATE INDEX plans_kind_idx ON app.plans (kind, name) WHERE active;
COMMENT ON TABLE app.plans IS 'Stable public plan identities grouped by account kind; pricing and quotas belong to immutable plan versions.';

CREATE TABLE app.plan_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id uuid NOT NULL REFERENCES app.plans (id) ON DELETE RESTRICT,
    version integer NOT NULL CHECK (version > 0),
    currency text NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
    price_minor bigint NOT NULL CHECK (price_minor >= 0),
    active_case_limit integer NOT NULL CHECK (active_case_limit >= 0),
    member_limit integer NOT NULL CHECK (member_limit > 0),
    bonus_case_limit integer CHECK (bonus_case_limit IS NULL OR bonus_case_limit >= active_case_limit),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT plan_versions_plan_version_key UNIQUE (plan_id, version)
);
COMMENT ON TABLE app.plan_versions IS 'Versioned BDT prices in minor units and base quotas. Existing subscriptions retain the version they purchased.';
COMMENT ON COLUMN app.plan_versions.bonus_case_limit IS 'Replacement active-case limit after verified bonus eligibility, not an additive number of cases.';

CREATE TABLE app.workspace_entitlements (
    workspace_id uuid PRIMARY KEY REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    plan_version_id uuid NOT NULL REFERENCES app.plan_versions (id) ON DELETE RESTRICT,
    active_case_limit integer NOT NULL CHECK (active_case_limit >= 0),
    member_limit integer NOT NULL CHECK (member_limit > 0),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workspace_entitlements_plan_version_idx ON app.workspace_entitlements (plan_version_id);
COMMENT ON TABLE app.workspace_entitlements IS 'Service-controlled effective workspace quotas. Triggers serialize capacity changes by writing the parent workspace row.';

CREATE TABLE app.subscriptions (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    plan_version_id uuid NOT NULL REFERENCES app.plan_versions (id) ON DELETE RESTRICT,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled')),
    provider text NOT NULL CHECK (btrim(provider) <> ''),
    provider_subscription_id text CHECK (provider_subscription_id IS NULL OR btrim(provider_subscription_id) <> ''),
    current_period_start timestamptz,
    current_period_end timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, id),
    CONSTRAINT subscriptions_period_order CHECK (
        (current_period_start IS NULL AND current_period_end IS NULL)
        OR (current_period_start IS NOT NULL AND current_period_end IS NOT NULL AND current_period_end > current_period_start)
    ),
    CONSTRAINT subscriptions_provider_reference_key UNIQUE (provider, provider_subscription_id)
);
CREATE UNIQUE INDEX subscriptions_current_workspace_key ON app.subscriptions (workspace_id) WHERE status IN ('trialing', 'active', 'past_due');
CREATE INDEX subscriptions_plan_version_idx ON app.subscriptions (plan_version_id);
COMMENT ON TABLE app.subscriptions IS 'Tenant subscription history with at most one non-cancelled subscription and provider-scoped external identifiers.';

CREATE TABLE app.invoices (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    subscription_id uuid,
    number text NOT NULL CHECK (btrim(number) <> ''),
    amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
    currency text NOT NULL DEFAULT 'BDT' CHECK (currency = 'BDT'),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'paid', 'void')),
    issued_at timestamptz,
    due_at timestamptz,
    paid_at timestamptz,
    PRIMARY KEY (workspace_id, id),
    CONSTRAINT invoices_workspace_number_key UNIQUE (workspace_id, number),
    FOREIGN KEY (workspace_id, subscription_id) REFERENCES app.subscriptions (workspace_id, id) ON DELETE RESTRICT,
    CONSTRAINT invoices_due_order CHECK (due_at IS NULL OR issued_at IS NULL OR due_at >= issued_at),
    CONSTRAINT invoices_paid_state CHECK ((status = 'paid') = (paid_at IS NOT NULL))
);
CREATE INDEX invoices_subscription_idx ON app.invoices (workspace_id, subscription_id);
CREATE INDEX invoices_workspace_issued_idx ON app.invoices (workspace_id, issued_at DESC, id);
CREATE INDEX invoices_unpaid_due_idx ON app.invoices (workspace_id, due_at) WHERE status = 'open';
COMMENT ON TABLE app.invoices IS 'Workspace-scoped invoice records with integer money and tenant-safe subscription links.';

CREATE TABLE app.payment_events (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    provider text NOT NULL CHECK (btrim(provider) <> ''),
    provider_event_id text NOT NULL CHECK (btrim(provider_event_id) <> ''),
    event_type text NOT NULL CHECK (btrim(event_type) <> ''),
    payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
    received_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
    PRIMARY KEY (workspace_id, id),
    CONSTRAINT payment_events_provider_event_key UNIQUE (provider, provider_event_id),
    CONSTRAINT payment_events_processed_state CHECK ((status = 'processed') = (processed_at IS NOT NULL))
);
CREATE INDEX payment_events_pending_idx ON app.payment_events (received_at, workspace_id, id) WHERE status IN ('pending', 'failed');
COMMENT ON TABLE app.payment_events IS 'Verified payment callback inbox with provider-level idempotency. Payload must exclude card data and provider secrets.';

CREATE TABLE app.notification_deliveries (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    reminder_id uuid,
    channel text NOT NULL CHECK (channel IN ('in_app', 'email', 'sms')),
    payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    sent_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    dedupe_key text NOT NULL CHECK (btrim(dedupe_key) <> ''),
    PRIMARY KEY (workspace_id, id),
    CONSTRAINT notification_deliveries_dedupe_key UNIQUE (workspace_id, dedupe_key),
    FOREIGN KEY (workspace_id, user_id) REFERENCES app.workspace_memberships (workspace_id, user_id) ON DELETE RESTRICT,
    FOREIGN KEY (workspace_id, reminder_id) REFERENCES app.reminders (workspace_id, id) ON DELETE RESTRICT,
    CONSTRAINT notification_deliveries_sent_state CHECK ((status = 'sent') = (sent_at IS NOT NULL))
);
CREATE INDEX notification_deliveries_user_idx ON app.notification_deliveries (workspace_id, user_id, created_at DESC, id);
CREATE INDEX notification_deliveries_reminder_idx ON app.notification_deliveries (workspace_id, reminder_id);
CREATE INDEX notification_deliveries_pending_idx ON app.notification_deliveries (next_attempt_at, workspace_id, id) WHERE status IN ('pending', 'failed');
COMMENT ON TABLE app.notification_deliveries IS 'Idempotent notification queue with tenant-member recipients and retry bookkeeping. Provider delivery is implemented outside the database.';

CREATE TABLE app.outbox_events (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    aggregate_type text NOT NULL CHECK (btrim(aggregate_type) <> ''),
    aggregate_id uuid NOT NULL,
    event_type text NOT NULL CHECK (btrim(event_type) <> ''),
    payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
    dedupe_key text NOT NULL CHECK (btrim(dedupe_key) <> ''),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'done', 'failed')),
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    available_at timestamptz NOT NULL DEFAULT now(),
    locked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz,
    PRIMARY KEY (workspace_id, id),
    CONSTRAINT outbox_events_dedupe_key UNIQUE (workspace_id, dedupe_key),
    CONSTRAINT outbox_events_processed_state CHECK ((status = 'done') = (processed_at IS NOT NULL)),
    CONSTRAINT outbox_events_lock_state CHECK ((status = 'processing') = (locked_at IS NOT NULL))
);
CREATE INDEX outbox_events_pending_idx ON app.outbox_events (available_at, created_at, workspace_id, id) WHERE status IN ('pending', 'failed');
CREATE INDEX outbox_events_stale_locks_idx ON app.outbox_events (locked_at, workspace_id, id) WHERE status = 'processing';
CREATE INDEX outbox_events_aggregate_idx ON app.outbox_events (workspace_id, aggregate_type, aggregate_id, created_at DESC);
COMMENT ON TABLE app.outbox_events IS 'Transactional event outbox. Workers claim due rows with SKIP LOCKED and perform idempotent external delivery after commit.';

CREATE TABLE app.audit_events (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    actor_id uuid REFERENCES app.users (id) ON DELETE RESTRICT,
    action text NOT NULL CHECK (btrim(action) <> ''),
    entity_table text NOT NULL CHECK (btrim(entity_table) <> ''),
    entity_id uuid,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
    occurred_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, id)
);
CREATE INDEX audit_events_workspace_time_idx ON app.audit_events (workspace_id, occurred_at DESC, id);
CREATE INDEX audit_events_entity_idx ON app.audit_events (workspace_id, entity_table, entity_id, occurred_at DESC);
CREATE INDEX audit_events_actor_idx ON app.audit_events (actor_id);
COMMENT ON TABLE app.audit_events IS 'Append-only tenant audit trail. Polymorphic entity references deliberately survive entity removal; metadata contains selected facts, not document bodies or secrets.';

CREATE TABLE app.retention_policies (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    resource_type text NOT NULL CHECK (resource_type IN ('cases', 'documents', 'audit_events', 'payment_events', 'notification_deliveries')),
    retention_days integer CHECK (retention_days IS NULL OR retention_days > 0),
    grace_days integer NOT NULL DEFAULT 0 CHECK (grace_days >= 0),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, resource_type)
);
COMMENT ON TABLE app.retention_policies IS 'Explicit tenant lifecycle settings. No statutory retention periods are assumed or seeded; null retention_days means no automatic time-based deletion.';

CREATE TABLE app.legal_holds (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid,
    reason text NOT NULL CHECK (btrim(reason) <> ''),
    placed_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    placed_at timestamptz NOT NULL DEFAULT now(),
    released_at timestamptz,
    released_by uuid REFERENCES app.users (id) ON DELETE RESTRICT,
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    CONSTRAINT legal_holds_release_actor CHECK ((released_at IS NULL) = (released_by IS NULL)),
    CONSTRAINT legal_holds_release_order CHECK (released_at IS NULL OR released_at >= placed_at)
);
CREATE INDEX legal_holds_case_idx ON app.legal_holds (workspace_id, case_id);
CREATE INDEX legal_holds_active_idx ON app.legal_holds (workspace_id, case_id) WHERE released_at IS NULL;
CREATE INDEX legal_holds_placed_by_idx ON app.legal_holds (placed_by);
CREATE INDEX legal_holds_released_by_idx ON app.legal_holds (released_by);
COMMENT ON TABLE app.legal_holds IS 'Deletion holds on one case or an entire workspace when case_id is null. Release identity and time remain recorded.';

CREATE TABLE app.deletion_requests (
    workspace_id uuid NOT NULL REFERENCES app.workspaces (id) ON DELETE RESTRICT,
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    case_id uuid,
    requested_by uuid NOT NULL REFERENCES app.users (id) ON DELETE RESTRICT,
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'processing', 'completed', 'rejected')),
    reason text NOT NULL CHECK (btrim(reason) <> ''),
    requested_at timestamptz NOT NULL DEFAULT now(),
    eligible_after timestamptz,
    completed_at timestamptz,
    PRIMARY KEY (workspace_id, id),
    FOREIGN KEY (workspace_id, case_id) REFERENCES app.cases (workspace_id, id) ON DELETE RESTRICT,
    CONSTRAINT deletion_requests_eligible_order CHECK (eligible_after IS NULL OR eligible_after >= requested_at),
    CONSTRAINT deletion_requests_completed_state CHECK ((status = 'completed') = (completed_at IS NOT NULL)),
    CONSTRAINT deletion_requests_completion_order CHECK (completed_at IS NULL OR completed_at >= requested_at)
);
CREATE INDEX deletion_requests_case_idx ON app.deletion_requests (workspace_id, case_id);
CREATE INDEX deletion_requests_requested_by_idx ON app.deletion_requests (requested_by);
CREATE INDEX deletion_requests_queue_idx ON app.deletion_requests (eligible_after, workspace_id, id) WHERE status IN ('approved', 'processing');
COMMENT ON TABLE app.deletion_requests IS 'Reviewable deletion workflow for a case or a workspace. A request is not permission to bypass retention or an active hold.';

-- Snapshot of src/domain.ts PLANS on 2026-11-05. Prices there are BDT major
-- units; these rows store minor units. Bonus quotas replace the base quota.
WITH catalog (code, kind, name, price_minor, active_case_limit, member_limit, bonus_case_limit) AS (
    VALUES
        ('advocate_free', 'advocate', 'Free', 0::bigint, 1, 1, 3),
        ('advocate_starter', 'advocate', 'Starter', 49900::bigint, 30, 1, 50),
        ('advocate_plus', 'advocate', 'Plus', 99900::bigint, 150, 3, NULL::integer),
        ('advocate_pro', 'advocate', 'Pro', 199900::bigint, 500, 6, NULL::integer),
        ('advocate_max', 'advocate', 'Max', 349900::bigint, 2000, 10, NULL::integer),
        ('personal_free', 'personal', 'Free', 0::bigint, 2, 1, NULL::integer),
        ('personal_personal', 'personal', 'Personal', 19900::bigint, 10, 1, NULL::integer),
        ('personal_family', 'personal', 'Family', 49900::bigint, 30, 3, NULL::integer),
        ('personal_community_pro', 'personal', 'Community Pro', 99900::bigint, 100, 6, NULL::integer),
        ('personal_community_max', 'personal', 'Community Max', 149900::bigint, 300, 10, NULL::integer)
), inserted_plans AS (
    INSERT INTO app.plans (code, kind, name)
    SELECT code, kind, name FROM catalog
    RETURNING id, code
)
INSERT INTO app.plan_versions (plan_id, version, currency, price_minor, active_case_limit, member_limit, bonus_case_limit)
SELECT p.id, 1, 'BDT', c.price_minor, c.active_case_limit, c.member_limit, c.bonus_case_limit
FROM inserted_plans p
JOIN catalog c ON c.code = p.code;
