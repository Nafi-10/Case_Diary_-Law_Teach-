# Case Diary data model

The schema has **35 application tables** in `app`, organized into identity (9), casework (14), and operations (12). Open [ERD.html](ERD.html) for an offline interactive map, or use [ERD.mmd](ERD.mmd), which contains every column and all **67 declared foreign-key relationships**. The smaller diagrams below emphasize the business structure; the complete source includes creator/actor links and redundant tenant references as well.

## New update - 1 December 2026

Migrations 0007-0008 keep the 35 tables and 67 foreign keys unchanged. Only Advocate tenants are active product workspaces; retired personal tenants and five inactive personal plans remain available for administrator recovery. Immutable Pro/Max version-2 prices now support five/ten staff seats. Existing purchase versions are preserved. Client notifications without staff accounts remain a planned integration: external contact recipients and consent require a future schema addition.

### Previous update - 9 November 2026

Migrations 0001-0006 defined identity, casework, billing, sharing and lifecycle boundaries for both historical audiences. The previous local PostgreSQL verification passed 42 tests. That result does not validate migrations 0007-0008; native execution is currently blocked by Windows Application Control.

## Reading the model

- `users` are global authenticated people. `workspaces` are tenants. A person can belong to several workspaces and have a different role in each.
- A tenant-owned entity normally has primary key `(workspace_id, id)`. Join tables use natural composite keys. A case-linked foreign key includes `workspace_id`, preventing a case ID from another tenant from being substituted.
- `workspace_memberships` has key `(workspace_id, user_id)`. Assignments, task assignees, reminder owners and notification recipients reference this pair.
- UUIDs default to PostgreSQL `gen_random_uuid()`. Times representing instants use `timestamptz`; a hearing retains local `hearing_date`, optional `hearing_time`, and `timezone`.
- In the complete Mermaid diagram, a circle means optional, a bar means one, and a crow's foot means many. Solid edges identify relationships whose local foreign-key columns are part of the child primary key; dotted edges are other foreign keys. Composite-key labels name all local columns. `UK` marks single-column unique constraints; compound and partial uniqueness is described below and in SQL.
- `audit_events.entity_id` and `outbox_events.aggregate_id` are intentionally polymorphic references, not foreign keys. They preserve event identity independently of the referenced record's lifecycle.

## Identity and tenant membership

```mermaid
erDiagram
    users ||--o| user_preferences : user_id
    users ||--o| advocate_profiles : user_id
    users ||..o{ profile_assets : user_id
    users ||..o{ workspaces : created_by
    users ||--o{ workspace_memberships : user_id
    workspaces ||--o{ workspace_memberships : workspace_id
    workspaces ||--o{ invitations : workspace_id
    invitations ||--o{ invitation_cases : workspace_and_invitation
    courts ||--o{ court_translations : court_id
```

| Table                   | Key and relationships                                                        | Stored facts and constraints                                                                                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                 | PK `id`; unique `(auth_provider, auth_subject)`                              | External authentication identity, email and trusted verification timestamp, display name, phone, `active/disabled` status and `en/bn` locale. Email has an indexed lowercase lookup and is not assumed globally unique. No password is stored.              |
| `user_preferences`      | PK/FK `user_id → users`                                                      | Timezone and JSON object of notification preferences. Known preference values must be booleans.                                                                                                                                                             |
| `advocate_profiles`     | PK/FK `user_id → users`                                                      | Enrollment, association, location, `incomplete/pending/verified/rejected` verification and protected `bonus_eligible`.                                                                                                                                      |
| `profile_assets`        | PK `id`; `user_id → users`; unique `object_key`                              | Private image/proof metadata, SHA-256 digest, 1–10 MiB bytes, MIME, `pending/clean/rejected` scan state. Images accept JPEG/PNG; proof also accepts PDF.                                                                                                    |
| `workspaces`            | PK `id`; `created_by → users`                                                | Tenant name, active `advocate` or retired historical `personal` kind, timezone, `active/suspended/deletion_pending` status, creation/update timestamps and soft-deletion timestamp.                                                                         |
| `workspace_memberships` | PK `(workspace_id, user_id)`; FKs to workspace/user                          | `owner/admin/advocate/assistant/viewer/client` role, `all/assigned` case scope, `active/suspended` status. Owners require `all`; clients require `assigned`.                                                                                                |
| `invitations`           | PK `(workspace_id, id)`; workspace and inviter-user FKs; unique `token_hash` | Recipient email, non-owner role, scope, expiration and acceptance/revocation timestamps. Only a 32-byte digest is stored. At most one unresolved invitation per normalized email per workspace; revoke an expired unresolved invitation before replacement. |
| `courts`                | PK `id`; unique `code`                                                       | Curated global court code, district and active flag. No assumed court facts are seeded.                                                                                                                                                                     |
| `court_translations`    | PK `(court_id, locale)`; FK to court                                         | English/Bangla court display names with trigram search.                                                                                                                                                                                                     |

## Casework and sharing

```mermaid
erDiagram
    workspaces ||--o{ cases : owns
    courts |o..o{ cases : court_id
    workspaces ||--o{ parties : owns
    parties ||..o{ party_contacts : tenant_and_party
    parties ||--o{ case_parties : tenant_and_party
    cases ||--o{ case_parties : tenant_and_case
    cases ||--o{ case_assignments : tenant_and_case
    workspace_memberships ||--o{ case_assignments : tenant_and_user
    cases ||--o{ invitation_cases : tenant_and_case
    cases ||..o{ case_access_grants : owning_tenant_and_case
    workspace_memberships ||..o{ case_access_grants : recipient_tenant_and_user
    cases ||..o{ hearings : tenant_and_case
    cases ||..o{ case_notes : tenant_and_case
    cases ||..o{ case_status_events : tenant_and_case
    cases |o..o{ tasks : optional_case
    cases |o..o{ reminders : optional_case
    cases |o..o{ documents : optional_case
    documents ||..o{ document_versions : tenant_and_document
```

| Table                | Key and relationships                                                                                                                 | Stored facts and constraints                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parties`            | PK `(workspace_id, id)`; workspace and creator-user FKs                                                                               | Person/organization display name and soft-deletion history. The address book is private to eligible staff.                                                                                                                                                                                |
| `party_contacts`     | PK `(workspace_id, id)`; composite FK to party; workspace FK                                                                          | `email/phone/address` contact kind and nonblank value. Case sharing does not disclose this table.                                                                                                                                                                                         |
| `cases`              | PK `(workspace_id, id)`; workspace, optional court and creator-user FKs                                                               | Raw and optional normalized case number, type, filing date, status, title, timestamps, soft deletion and optimistic version. Case numbers have **no assumed natural uniqueness**. Types: civil, criminal, family, labour, commercial, other. Statuses: active, pending, closed, archived. |
| `case_parties`       | PK `(workspace_id, case_id, party_id, role)`; composite FKs to case/party                                                             | Case-specific participant role and retained `name_snapshot`. External readers receive permitted case snapshots, not the private party directory.                                                                                                                                          |
| `case_assignments`   | PK `(workspace_id, case_id, user_id)`; composite FKs to case/membership; assigner-user FK                                             | `read/edit` assignment access. Assigned-scope access also depends on the member's workspace role.                                                                                                                                                                                         |
| `invitation_cases`   | PK `(workspace_id, invitation_id, case_id)`; composite FKs to invitation/case                                                         | Selected cases that become member assignments when a scoped invitation is accepted.                                                                                                                                                                                                       |
| `case_access_grants` | PK `(workspace_id, id)`; composite FK to owned case and to `(grantee_workspace_id, grantee_user_id)` membership                       | Cross-workspace `view/edit`, independent `can_download`, expiration and revocation. Recipient workspace must differ from owner. One unrevoked grant per case/recipient membership; expired grants must be revoked or extended before replacement.                                         |
| `hearings`           | PK `(workspace_id, id)`; composite FK to case; creator-user FK                                                                        | Local date/time/timezone, proceeding, optional outcome, `scheduled/held/cancelled` status, timestamps and optimistic version. Calendar and per-case history indexes support next-hearing queries.                                                                                         |
| `case_notes`         | PK `(workspace_id, id)`; composite FK to case; creator-user FK                                                                        | Nonblank body, `internal/shared` classification (default internal), timestamps and optimistic version.                                                                                                                                                                                    |
| `case_status_events` | PK `(workspace_id, id)`; composite FK to case; nullable actor-user FK                                                                 | Append-only status transition and timestamp. `from_status` may be null for initial creation; an event cannot repeat the same nonnull prior status.                                                                                                                                        |
| `tasks`              | PK `(workspace_id, id)`; workspace FK; optional composite case and assignee-membership FKs; creator-user FK                           | Title/description, high/medium/low priority, optional due date, open/done state, completion timestamp and optimistic version. Done state and completion timestamp must agree.                                                                                                             |
| `reminders`          | PK `(workspace_id, id)`; workspace and creator-user FKs; optional composite case FK; membership FK for `user_id`                      | Personal reminder title, absolute scheduled instant and pending/done/cancelled state.                                                                                                                                                                                                     |
| `documents`          | PK `(workspace_id, id)`; workspace/creator-user FKs; optional composite case FK                                                       | Logical document title/category, internal/shared visibility, timestamps, soft deletion and optimistic version.                                                                                                                                                                            |
| `document_versions`  | PK `(workspace_id, id)`; composite document FK; uploader-user FK; unique object key and `(workspace_id, document_id, version_number)` | Immutable version identity, bytes, MIME and 32-byte SHA-256. Permitted MIME types are PDF, DOC, DOCX, JPEG, PNG and TXT; size is 1–10 MiB. Separate scan status gates download visibility.                                                                                                |

The explicit cross-workspace grant is the only case-sharing path. A recipient uses their own workspace context while querying the case's owning `workspace_id`. Sharing does not clone the case or consume the recipient's owned-case quota.

## Billing, delivery and lifecycle

```mermaid
erDiagram
    plans ||..o{ plan_versions : plan_id
    plan_versions ||..o{ workspace_entitlements : effective_plan
    workspaces ||--o| workspace_entitlements : workspace_id
    plan_versions ||..o{ subscriptions : purchased_version
    workspaces ||--o{ subscriptions : workspace_id
    subscriptions |o..o{ invoices : tenant_and_subscription
    workspaces ||--o{ payment_events : workspace_id
    workspace_memberships ||..o{ notification_deliveries : tenant_and_user
    reminders |o..o{ notification_deliveries : optional_reminder
    workspaces ||--o{ outbox_events : workspace_id
    workspaces ||--o{ audit_events : workspace_id
    workspaces ||--o{ retention_policies : workspace_id
    workspaces ||--o{ legal_holds : workspace_id
    cases |o..o{ legal_holds : optional_case
    workspaces ||--o{ deletion_requests : workspace_id
    cases |o..o{ deletion_requests : optional_case
```

| Table                     | Key and relationships                                                                                                                | Stored facts and constraints                                                                                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `plans`                   | PK `id`; unique `code`                                                                                                               | Stable plan identity, immutable kind, name and active flag. Five Advocate plans are current; five personal plans are inactive historical records.                                                                                 |
| `plan_versions`           | PK `id`; FK `plan_id`; unique `(plan_id, version)`                                                                                   | BDT price in minor units, nonnegative active-case quota, positive member quota and optional replacement bonus quota. The current Advocate versions match `src/domain.ts`.                                                         |
| `workspace_entitlements`  | PK/FK `workspace_id`; plan-version FK                                                                                                | Protected effective active-case/member limits and update time. Entitlements are applied explicitly; changing a catalog row is not a billing transition.                                                                           |
| `subscriptions`           | PK `(workspace_id, id)`; workspace and plan-version FKs                                                                              | Trialing/active/past_due/cancelled history, provider reference and optional paired period dates. One non-cancelled subscription per workspace; provider subscription IDs are unique within each provider.                         |
| `invoices`                | PK `(workspace_id, id)`; workspace FK; optional composite subscription FK; unique `(workspace_id, number)`                           | Integer BDT amount, draft/open/paid/void state, issue/due/paid times. Paid state requires a payment timestamp.                                                                                                                    |
| `payment_events`          | PK `(workspace_id, id)`; workspace FK; unique `(provider, provider_event_id)`                                                        | Verified callback inbox, event type, JSON-object payload, received/processed times and pending/processed/failed state. Idempotency is provider-wide.                                                                              |
| `notification_deliveries` | PK `(workspace_id, id)`; workspace FK; composite recipient-membership and optional reminder FKs; unique `(workspace_id, dedupe_key)` | In-app/email/SMS payload, pending/sent/failed state, attempt count, next retry, sent and created times.                                                                                                                           |
| `outbox_events`           | PK `(workspace_id, id)`; workspace FK; unique `(workspace_id, dedupe_key)`                                                           | Aggregate identity, event type, JSON-object payload, pending/processing/done/failed state, retries, availability, claim lock and processed times. Polymorphic aggregate IDs intentionally have no FK.                             |
| `audit_events`            | PK `(workspace_id, id)`; workspace and nullable actor-user FKs                                                                       | Append-only action, entity table/optional ID, selected JSON metadata and occurrence time. The entity reference intentionally remains readable after target removal.                                                               |
| `retention_policies`      | PK `(workspace_id, resource_type)`; workspace FK                                                                                     | Resource types cases/documents/audit_events/payment_events/notification_deliveries; optional positive retention days and nonnegative grace days. No periods are seeded. Null retention days does not schedule automatic deletion. |
| `legal_holds`             | PK `(workspace_id, id)`; workspace FK; optional composite case FK; placement/release user FKs                                        | Reason, placement and release history. A null case ID applies to the whole workspace. Release actor/time must be paired.                                                                                                          |
| `deletion_requests`       | PK `(workspace_id, id)`; workspace FK; optional composite case FK; requester-user FK                                                 | Reason, pending/approved/processing/completed/rejected state, request time, optional eligibility and completion times. A null case ID targets the workspace.                                                                      |

## Constraints that cross domains

All declared foreign keys use `ON DELETE RESTRICT`. Soft deletion, suspension and explicit lifecycle processing preserve referenced history. A document version is a distinct immutable object reference; changing a document title does not rewrite file history. The user who created shared case content can be external to the owning workspace, so actor/creator fields reference global `users`, while assignment and recipient fields use tenant memberships.

State fields use text with explicit `CHECK` constraints instead of unconstrained frontend labels. The API maps title-cased UI values to lowercase database codes. `version` on cases, hearings, notes, tasks and documents is an optimistic concurrency counter; document `version_number` and plan `version` are separate publication/version identities.

See [README.md](README.md) for access rules, workflow functions, migration instructions and deployment responsibilities. The SQL files are authoritative when integrating new fields or changing constraints.

## Complete column inventory

The following inventory lists all **292 columns** in SQL declaration order. Types, nullability and key markers appear in the complete Mermaid source and interactive HTML details; field meaning and constraints are described above.

| Table                     | Columns                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                   | `id`, `auth_provider`, `auth_subject`, `email`, `email_verified_at`, `display_name`, `phone`, `status`, `locale`, `created_at`, `updated_at`                                                |
| `user_preferences`        | `user_id`, `timezone`, `notification_preferences`                                                                                                                                           |
| `advocate_profiles`       | `user_id`, `enrollment`, `association`, `location`, `verification`, `bonus_eligible`                                                                                                        |
| `profile_assets`          | `id`, `user_id`, `kind`, `object_key`, `mime`, `size_bytes`, `sha256`, `scan_status`, `created_at`                                                                                          |
| `workspaces`              | `id`, `name`, `kind`, `timezone`, `status`, `created_by`, `created_at`, `updated_at`, `deleted_at`                                                                                          |
| `workspace_memberships`   | `workspace_id`, `user_id`, `role`, `case_scope`, `status`, `created_at`                                                                                                                     |
| `invitations`             | `workspace_id`, `id`, `email`, `role`, `case_scope`, `token_hash`, `expires_at`, `accepted_at`, `revoked_at`, `invited_by`, `created_at`                                                    |
| `courts`                  | `id`, `code`, `district`, `active`                                                                                                                                                          |
| `court_translations`      | `court_id`, `locale`, `name`                                                                                                                                                                |
| `parties`                 | `workspace_id`, `id`, `display_name`, `kind`, `created_by`, `created_at`, `updated_at`, `deleted_at`                                                                                        |
| `party_contacts`          | `workspace_id`, `id`, `party_id`, `kind`, `value`                                                                                                                                           |
| `cases`                   | `workspace_id`, `id`, `case_number`, `normalized_case_number`, `court_id`, `case_type`, `filing_date`, `status`, `title`, `created_by`, `created_at`, `updated_at`, `deleted_at`, `version` |
| `case_parties`            | `workspace_id`, `case_id`, `party_id`, `role`, `name_snapshot`                                                                                                                              |
| `case_assignments`        | `workspace_id`, `case_id`, `user_id`, `access_level`, `assigned_by`, `created_at`                                                                                                           |
| `invitation_cases`        | `workspace_id`, `invitation_id`, `case_id`                                                                                                                                                  |
| `case_access_grants`      | `workspace_id`, `id`, `case_id`, `grantee_workspace_id`, `grantee_user_id`, `permission`, `can_download`, `expires_at`, `revoked_at`, `granted_by`, `created_at`                            |
| `hearings`                | `workspace_id`, `id`, `case_id`, `hearing_date`, `hearing_time`, `timezone`, `proceeding`, `outcome`, `status`, `created_by`, `created_at`, `updated_at`, `version`                         |
| `case_notes`              | `workspace_id`, `id`, `case_id`, `body`, `visibility`, `created_by`, `created_at`, `updated_at`, `version`                                                                                  |
| `case_status_events`      | `workspace_id`, `id`, `case_id`, `from_status`, `to_status`, `actor_id`, `occurred_at`                                                                                                      |
| `tasks`                   | `workspace_id`, `id`, `case_id`, `assignee_user_id`, `title`, `description`, `priority`, `due_date`, `status`, `completed_at`, `created_by`, `created_at`, `updated_at`, `version`          |
| `reminders`               | `workspace_id`, `id`, `case_id`, `user_id`, `title`, `scheduled_at`, `status`, `created_by`, `created_at`, `updated_at`                                                                     |
| `documents`               | `workspace_id`, `id`, `case_id`, `title`, `category`, `visibility`, `created_by`, `created_at`, `updated_at`, `deleted_at`, `version`                                                       |
| `document_versions`       | `workspace_id`, `id`, `document_id`, `version_number`, `object_key`, `size_bytes`, `mime`, `sha256`, `scan_status`, `uploaded_by`, `created_at`                                             |
| `plans`                   | `id`, `code`, `kind`, `name`, `active`                                                                                                                                                      |
| `plan_versions`           | `id`, `plan_id`, `version`, `currency`, `price_minor`, `active_case_limit`, `member_limit`, `bonus_case_limit`, `created_at`                                                                |
| `workspace_entitlements`  | `workspace_id`, `plan_version_id`, `active_case_limit`, `member_limit`, `updated_at`                                                                                                        |
| `subscriptions`           | `workspace_id`, `id`, `plan_version_id`, `status`, `provider`, `provider_subscription_id`, `current_period_start`, `current_period_end`, `created_at`, `updated_at`                         |
| `invoices`                | `workspace_id`, `id`, `subscription_id`, `number`, `amount_minor`, `currency`, `status`, `issued_at`, `due_at`, `paid_at`                                                                   |
| `payment_events`          | `workspace_id`, `id`, `provider`, `provider_event_id`, `event_type`, `payload`, `received_at`, `processed_at`, `status`                                                                     |
| `notification_deliveries` | `workspace_id`, `id`, `user_id`, `reminder_id`, `channel`, `payload`, `status`, `attempt_count`, `next_attempt_at`, `sent_at`, `created_at`, `dedupe_key`                                   |
| `outbox_events`           | `workspace_id`, `id`, `aggregate_type`, `aggregate_id`, `event_type`, `payload`, `dedupe_key`, `status`, `attempt_count`, `available_at`, `locked_at`, `created_at`, `processed_at`         |
| `audit_events`            | `workspace_id`, `id`, `actor_id`, `action`, `entity_table`, `entity_id`, `metadata`, `occurred_at`                                                                                          |
| `retention_policies`      | `workspace_id`, `resource_type`, `retention_days`, `grace_days`, `updated_at`                                                                                                               |
| `legal_holds`             | `workspace_id`, `id`, `case_id`, `reason`, `placed_by`, `placed_at`, `released_at`, `released_by`                                                                                           |
| `deletion_requests`       | `workspace_id`, `id`, `case_id`, `requested_by`, `status`, `reason`, `requested_at`, `eligible_after`, `completed_at`                                                                       |
