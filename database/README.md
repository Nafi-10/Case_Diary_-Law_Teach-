# Case Diary PostgreSQL database

This directory supplies the normalized PostgreSQL **17+** schema for the existing Case Diary application: 35 tables, tenant-safe relationships, row-level access control, checked workflow functions, transaction guards, and integration tests. It does not connect the React frontend to a backend or provision authentication, object storage, payment providers, notification delivery or backups.

Open [ERD.html](ERD.html) directly in a browser for an offline interactive diagram with all 35 tables and 67 foreign keys. Select a table to highlight its relationships and inspect its columns. [ERD.md](ERD.md) contains the data dictionary and domain diagrams; [ERD.mmd](ERD.mmd) is the complete Mermaid source. The migration SQL is the authoritative schema.

## Layout and migration order

| File                                      | Responsibility                                                                                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `migrations/0001_bootstrap.sql`           | PostgreSQL version check; distinct owner/application/service group roles; `app`, `private` and `extensions` schemas; `pg_trgm`; transaction-context readers. |
| `migrations/0002_identity.sql`            | Users, profiles/assets, workspaces/memberships, invitations and translated court catalog.                                                                    |
| `migrations/0003_casework.sql`            | Parties, cases, assignment/sharing, hearings, classified notes, tasks, reminders and document versions.                                                      |
| `migrations/0004_operations.sql`          | Plan versions and entitlements, billing, delivery/outbox, audit and lifecycle records; original version-1 plan seeds (historical catalog).                   |
| `migrations/0005_security.sql`            | Forced RLS on every application table, column grants, checked authorization helpers and the safe member directory.                                           |
| `migrations/0006_workflows.sql`           | Quotas, owner protection, optimistic concurrency, immutable history, hold guards, audit/outbox and transactional application functions.                      |
| `migrations/0007_advocate_only.sql`       | Advocate-only provisioning and runtime policies; preserves retired tenants and historical plan records.                                                      |
| `migrations/0008_advocate_seat_plans.sql` | Appends Pro and Max version 2 prices and staff limits without rewriting existing subscriptions.                                                              |
| `scripts/migrate.mjs`                     | Transactional, checksummed migrations serialized by an advisory lock.                                                                                        |
| `scripts/test-postgres.mjs`               | Isolated native PostgreSQL integration-test harness.                                                                                                         |
| `tests/`                                  | Migration, access, constraint and concurrency regression tests.                                                                                              |

Every migration after bootstrap starts with `SET LOCAL ROLE case_diary_owner`. The runner supplies `BEGIN`/`COMMIT`; files do not own the surrounding transaction. Applied files must never be edited in a deployed database's release history. Add a new numbered migration for any later change. There is no destructive reset/down command.

## Current product scope - 1 December 2026

Only Advocate / Law Chamber workspaces can be provisioned. Migration 0007 keeps existing personal tenants, memberships, cases and purchases for administrator recovery, retires their five plans, and denies ordinary application and worker access to those tenants. Product kinds cannot be changed to relabel historical records. Migrations 0001-0006 remain unchanged.

The current paid catalog offers Starter (BDT 499, 1 member), Plus (999, 3), Pro (1,499, 5) and Max (2,499, 10), per month. The advocate owner occupies one staff seat; juniors and chamber staff use separate logins. Migration 0008 appends immutable Pro and Max versions. Existing entitlements and purchases continue to reference their original terms until a trusted explicit transition. Free, Starter and Plus retain version 1.

Client message recipients in the planned product will not need staff logins. The current notification schema addresses workspace members; delivering private case updates to external clients requires a consented client-contact/recipient model and a provider integration in a later migration. No client delivery or billing service is connected in this demo. Existing client-role memberships remain governed by the current membership quota.

The current migrations require execution verification before deployment: this machine's Windows Application Control blocked the embedded PostgreSQL plpgsql library on 1 December. Earlier recorded PostgreSQL checks cover migrations 0001-0006 only.

## Provisioning and running migrations

Use a **dedicated database** and a privileged deployment identity that can create roles, schemas and the `pg_trgm` extension, and can assume `case_diary_owner`. The migration role must be separate from runtime identities. Bootstrap validates existing named group roles rather than silently changing unsafe role attributes.

The three groups are `NOLOGIN`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOREPLICATION` and `NOBYPASSRLS`:

| Group                | Intended use                                                                                                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `case_diary_owner`   | Migration objects and narrowly checked security-definer functions. Never grant this group to a runtime login.                                                                                        |
| `case_diary_app`     | Trusted request-serving API connection. Per-user/per-workspace context and column grants constrain actions.                                                                                          |
| `case_diary_service` | Trusted identity, billing, upload/scanning, notification and lifecycle workers with explicit operational table grants. It has no direct grants to case content, private contacts, notes or hearings. |

Create separate deployment-managed login roles and grant each only its intended runtime group. Do not combine the application and service groups in one login. Bootstrap creates no runtime passwords or network authentication configuration. Configure TLS, authentication and database connection limits in the deployment platform; keep credentials in its secret manager.

With dependencies installed using `npm ci`, supply `DATABASE_URL` through the shell environment or deployment secret injection, then run:

```sh
npm run db:status
npm run db:migrate
npm run db:status
npm run test:db
```

The direct equivalents are `node database/scripts/migrate.mjs status`, `node database/scripts/migrate.mjs up` and `node database/scripts/test-postgres.mjs`. Omitting `up` selects migration application. Files must use strictly increasing `NNNN_name.sql` names; history verifies both filenames and checksums. Never insert an older migration behind an applied version. CI runs database checks in the `database-tests` job of `.github/workflows/ci.yml`.

Check migration history afterward and run database tests against an isolated database before deploying application changes. Do not place connection strings in source files, shell-history examples or frontend environment variables.

The integration harness can create a private temporary native PostgreSQL cluster when no `TEST_DATABASE_URL` is supplied. If that variable is supplied, it is an administrative connection used to create a randomly named test database; the supplied database is not the test target. The harness removes only its own temporary database. Use a dedicated development/CI server because database creation and role setup are privileged operations. On restricted Windows environments, the native PostgreSQL process may need an approved execution environment to create/rename its WAL files.

## Request identity and connection pooling

Only a trusted backend holds database credentials. It verifies an external authentication token, maps `(auth_provider, auth_subject)` to `app.users`, checks disabled status, and chooses the requested workspace before issuing user-facing SQL. The browser never supplies a trusted database actor ID and never receives SQL credentials.

Each request uses **one checked-out connection and one transaction**. Set transaction-local context with bound parameters before querying:

```js
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("SET LOCAL ROLE case_diary_app");
  await client.query(
    `SELECT set_config('app.user_id', $1, true),
            set_config('app.workspace_id', $2, true)`,
    [authenticatedUserId, requestedWorkspaceId],
  );

  const result = await client.query(
    `SELECT id, case_number, title, status, version
       FROM app.cases
      WHERE workspace_id = $1
      ORDER BY updated_at DESC, id
      LIMIT $2`,
    [requestedWorkspaceId, pageSize],
  );

  await client.query("COMMIT");
  return result.rows;
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
}
```

In a production adapter, discard a broken connection if rollback fails. Never use session-scoped `SET` for user/workspace context, and never run different parts of the transaction through independent `pool.query` calls. Local settings end with the transaction, preventing a reused connection from retaining the previous request's identity. Missing, malformed or unauthorized tenant context yields no protected tenant rows or a permission error; global reference catalogs are deliberately readable.

The settings are **trusted backend input, not cryptographic authentication**. Anyone able to issue arbitrary SQL using a runtime credential can change custom settings. RLS limits mistakes and supported application operations; it does not make an exposed SQL endpoint safe. Use bound parameters and explicit API input validation. PostgreSQL superusers and `BYPASSRLS` roles bypass RLS; deployment and restore credentials remain privileged. [PostgreSQL row-security reference](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).

## Access matrix

All application tables enable and force RLS. Table/column grants apply in addition to row policies; a row policy never grants a missing SQL privilege. The owner group has an internal policy for checked helper execution. Security-definer helpers pin `search_path` to `pg_catalog` and refer to application objects by schema-qualified names.

| Actor                 | Case access                                                                                                                                                                          | Private data and documents                                                                                                                                           | Administration                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner                 | All owned-workspace cases; read/edit.                                                                                                                                                | Eligible staff data, internal/shared notes and clean file versions.                                                                                                  | Workspace/member management, owner/admin privileges, sharing/invitations, manager reports, deletion requests and ownership transfer.                 |
| Admin                 | All owned-workspace cases; read/edit.                                                                                                                                                | Same case visibility as owner.                                                                                                                                       | Workspace and ordinary-member management, assignments, invitations/sharing and manager reports. Owner/admin promotion or demotion requires an owner. |
| Advocate / assistant  | `all` scope, own-created cases, or explicit assignments; other assigned-case editing requires `access_level='edit'`.                                                                 | Internal/shared content for accessible cases; eligible party directory; workspace-only items according to creator/assignee rules.                                    | No membership, sharing, billing or lifecycle administration.                                                                                         |
| Viewer                | Read accessible cases under all/assigned scope.                                                                                                                                      | Staff visibility includes internal notes and eligible party contacts; clean accessible document versions.                                                            | No case-content writes or tenant administration.                                                                                                     |
| Client                | Assigned cases only; role cannot have `all` scope.                                                                                                                                   | Case participant snapshots, hearings/status history, shared notes/documents; no private address book, internal notes or internal tasks.                              | Own preferences/reminders/deliveries only; no tenant administration.                                                                                 |
| External case grantee | Only the explicitly granted case while both Advocate workspaces and the recipient membership are active; revoked/expired grants fail. `edit` permits case/hearing/shared-note edits. | Shared notes/documents only. Clean file-version access additionally requires `can_download`. No party directory, internal notes, tasks or document-metadata editing. | Cannot re-share or manage the owning workspace.                                                                                                      |
| Service worker        | No direct case/party/note/hearing table grants.                                                                                                                                      | Trusted scan/version metadata processing and identity/profile administration. Upload authorization must originate from a checked application request.                | Explicit identity, entitlements, billing, delivery, audit append and lifecycle table grants; no schema ownership.                                    |

Ordinary users select only their own `users` row. `app.member_directory()` returns member IDs, display names, roles and status for the current authorized workspace, without exposing colleagues' auth subjects, emails or phone numbers. Auth provider/subject are immutable; email verification, user status, profile verification and bonus eligibility are protected from self-service updates.

Shared documents do not imply public storage. An API may issue a short-lived object URL only after selecting the **clean** permitted `document_versions` row under the requesting user's context. A document-list row alone does not establish download permission. Recheck access on every URL-issuance request, keep the storage bucket private and avoid caching authorization after grant revocation.

## Application functions and write rules

| Function                                                                                         | Behavior                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.create_workspace(name text, kind text) → uuid`                                              | Requires an active authenticated actor. Creates the workspace, version-1 Free entitlement, active owner membership and default user preferences atomically. It does not create a paid subscription.                         |
| `app.update_case(workspace uuid, case uuid, expected_version bigint, changes jsonb) → app.cases` | Checks edit access and applies only case number, normalized number, court, case type, filing date, status and title fields. Stale writes raise SQLSTATE `40001`.                                                            |
| `app.accept_invitation(token_hash bytea) → uuid`                                                 | Checks a 32-byte digest, verified matching email, unresolved/unexpired invitation, active workspace and a still-authorized inviter. Creates membership/selected assignments and consumes the invitation in one transaction. |
| `app.transfer_ownership(workspace uuid, new_owner uuid) → void`                                  | Requires current owner access and an existing active target member. Promotes the target and changes the caller to admin in one transaction.                                                                                 |
| `app.member_directory() → table`                                                                 | Returns the safe current-workspace member directory described above.                                                                                                                                                        |

Workspace creation and invitation acceptance are onboarding operations: they require a valid actor but can run before that actor has selected or joined the resulting workspace. After the function returns, use the returned workspace ID for subsequent request context.

Generate invitation tokens with a cryptographically secure random source. Deliver the raw token through the application workflow and pass only its SHA-256 digest to storage/acceptance. Do not log either invitation tokens or database credentials. Expired unresolved invitations and unrevoked grants remain covered by partial uniqueness; revoke or explicitly update the existing record before replacement.

For cases, hearings, case notes, tasks and documents, new records use `version=1`. Updates must supply exactly the previous version plus one; identifiers and creator attribution cannot change. For non-case records, use an expected-version predicate and handle a zero-row result as a conflict:

```sql
UPDATE app.tasks
   SET status = 'done', completed_at = clock_timestamp(), version = $3 + 1
 WHERE workspace_id = $1 AND id = $2 AND version = $3
 RETURNING *;
```

Return a conflict response and reload before replacing user edits. Retry an entire transaction when a serialization/deadlock failure is safely retryable; do not blindly replay a stale user patch. Completion timestamps must agree with state fields for tasks, invoices, payment events, notifications, outbox events and deletion requests.

Case/member capacity changes serialize by writing the **workspace row** inside the transaction. Active and pending owned cases with no soft-deletion timestamp consume case capacity; shared inbound cases do not. Active memberships consume seats. Profile bonus limits are replacement quotas, not additional cases. A trusted service must explicitly update effective entitlements when plan/verification decisions change; frontend booleans are not authority.

A deferred constraint requires an active owner at transaction commit. Use the transfer function instead of suspending/demoting the last owner. All foreign keys restrict deletion. Runtime application users have no blanket content-delete grants; assignment/invitation-case removal is separately scoped.

File versions, profile asset identity/bytes, plan versions, audit events and case-status history are immutable. Scan status is the explicit mutable exception for file/profile asset records. New file contents require a new private object and version row, followed by scanning. A MIME string and size check do not replace content inspection or malware scanning.

## Frontend integration

The current TypeScript application remains the source for existing user-facing features and initial plan catalog. The schema is a persistence contract for a future trusted API; no automatic IndexedDB/local-storage import is included.

| Existing frontend value                           | Database/API mapping                                                                                                                                             |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CaseRecord.number`, `type`, title-cased `status` | `cases.case_number`, lowercase `case_type` and lowercase `status`. Preserve raw case numbers; normalization is optional and not a deduplication authority.       |
| `party`, `opposite`, advocate text                | `parties` + role-labeled `case_parties` snapshots; actual members and `case_assignments` replace free-text user identity.                                        |
| `court` display text                              | Match a curated `court_id`; display its `court_translations` row for `en` or `bn`. Unknown legacy strings need reviewed mapping, not invented court identifiers. |
| `history`, next `hearing`, `time`, `proceeding`   | Separate `hearings` records; derive next hearing from scheduled records and history from prior records. Retain local court timezone.                             |
| `notes`                                           | `case_notes` with explicit internal/shared visibility. Do not silently share imported narrative.                                                                 |
| Task `done`, `assignee`, `due`, `priority`        | `tasks.status/completed_at`, same-workspace member UUID, optional `due_date`, lowercase priority.                                                                |
| Reminder local date/time                          | Convert using the chosen timezone into `reminders.scheduled_at`; display back in the user's selected timezone.                                                   |
| Document `file`/`Blob`, name, MIME and size       | Upload to private object storage; create logical `documents` and scanned `document_versions`. Keep raw file bytes outside PostgreSQL.                            |
| Member Pending status                             | An unresolved `invitations` row. Membership rows represent active/suspended accepted members.                                                                    |
| Profile proof/image strings and `bonusEligible`   | Private `profile_assets`, trusted verification and service-maintained eligibility/entitlements.                                                                  |
| Plan price                                        | BDT major units in the current frontend become integer minor units (`price × 100`) in immutable `plan_versions`.                                                 |
| `shared` boolean                                  | Derived from explicit `case_access_grants` and current actor/workspace context. Never a client-provided permission switch.                                       |

Use UUIDs returned by the API and carry the owning workspace ID for every case-linked operation. An inbound shared case retains its owner's ID even though the caller's transaction context names the recipient workspace. Preserve `version` through form load/save. Map SQLSTATE `23514` to a specific validation/quota/hold failure, `42501` to authorization failure, `23503` to an invalid relationship and `40001` to a conflict or transaction retry as appropriate; avoid leaking another tenant's existence in public error messages.

## Operational processing

Authentication provisioning, payment signature verification, object uploads/scans, email/SMS, scheduled delivery and deletion execution are outside these migrations. Deploy these workers only when their authorization, idempotency and failure handling are implemented.

- **Payment inbox:** verify provider authenticity before inserting; use `(provider, provider_event_id)` uniqueness to absorb redelivery. Apply billing and entitlement decisions in a transaction. Do not store card data or provider secrets in payload JSON.
- **Outbox:** case/hearing/reminder triggers append events within the same transaction as the change. A worker claims due records using `FOR UPDATE SKIP LOCKED`, sets processing/lock state, commits, performs an idempotent external operation, then marks completion. Recover stale claims and use bounded retries. Consumers must deduplicate by event ID; delivery is not exactly-once.
- **Notifications:** use a stable workspace `dedupe_key` per logical notification/recipient/channel. Respect the current member state and preferences before delivery. Set retry/sent fields consistently with status.
- **Audit:** trigger entries record selected changed field names, not entire case bodies, tokens or file bytes. Append-only table grants and triggers prevent ordinary mutation; database administrators remain trusted. If stronger independent retention is required, export to a separately controlled append-only store.
- **Monitoring:** track migration drift, failed quota writes, queue age, retry counts, stale claims, quarantined objects, replication/archive failures and restore-test results. Tune and review indexes using actual query plans and tenant sizes; maintain normal PostgreSQL vacuum/analyze operations.

## Retention and legal holds

No statutory retention period is assumed or seeded. A policy row is a configurable application decision that must be approved by the organization's responsible policy owner. An absent policy or null `retention_days` does not authorize automatic deletion. Store the approved case/document/audit/payment/notification retention and grace settings explicitly.

A hold may cover one case or the entire workspace. Active holds block substantive updates/deletes to the guarded case content; scan-only/version bookkeeping exceptions do not erase evidence. Hold checks and lifecycle mutations serialize on the workspace row. Holds with no case ID cover all casework, and releasing a hold records both identity and time.

`deletion_requests` records the review state; its existence, approval marker or elapsed timestamp does not perform deletion. No automatic retention scheduler or physical purge worker is supplied. A future controlled purge must recalculate applicable retention/grace dates, check every active hold, verify authorization, preserve the required audit evidence and coordinate database/object-storage removal. Account for backups and replicas in the approved policy. The restrictive foreign keys and immutable-history triggers intentionally make ad hoc cascading deletion unavailable.

## Backups and recovery

Choose recovery-point and recovery-time objectives for the deployment, configure managed or operator-maintained backups, and test restoration on a separate target. SQL migrations do not enable cloud backups, replication or WAL archiving.

Point-in-time recovery requires a usable base backup and an unbroken sequence of archived WAL covering the target time. Logical `pg_dump` backups do not substitute for the physical backup/WAL chain used by PITR. Monitor archive failures and test the recovery procedure against the running PostgreSQL major version. [PostgreSQL continuous archiving/PITR](https://www.postgresql.org/docs/17/continuous-archiving.html).

Logical exports are useful for portability and recovery exercises, but must include all application tables and migration history under an appropriately privileged backup identity; an ordinary RLS-limited application export is not a complete database backup. Restore role definitions/ownership and grants as part of the process, since a database dump expects referenced roles to exist. [PostgreSQL SQL dump and restore](https://www.postgresql.org/docs/17/backup-dump.html).

Protect backups with access controls and encryption. Back up private object storage and its version history separately: PostgreSQL stores object keys and hashes, not the files. A restore exercise should reconcile database version metadata against restored objects, verify SHA-256 where appropriate, check row counts/constraints, verify all 35 application tables still have forced RLS, inspect runtime role memberships, and rerun access tests before routing user traffic. Keep outbound payment/notification workers disabled during a restore exercise to avoid replaying live side effects.

## Scope of delivered controls

The schema supplies relational integrity, explicit access rules and transaction-level safeguards. Production readiness also depends on the trusted API, reviewed worker implementations, secret/network configuration, real identity and payment integrations, malware scanning, object-storage authorization, backup/restore operations and approved lifecycle policy. These systems must be implemented and verified separately; this migration set does not claim to provision them.
