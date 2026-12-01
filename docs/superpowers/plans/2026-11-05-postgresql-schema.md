# Case Diary PostgreSQL implementation plan

**Goal:** Deliver executable PostgreSQL migrations, an accurate ER diagram/data dictionary, least-privilege access policies, and integration tests for the approved database design.

**Architecture:** Dedicated PostgreSQL 17+ database with shared tenant tables; workspace is the tenant. `app` holds data, `private` holds checked authorization helpers. Users are global identities; memberships and case grants determine access. A trusted backend verifies identity and sets transaction-local `app.user_id` and `app.workspace_id`; SQL credentials never go to browsers. No frontend/backend connection is introduced in this task.

**Tech stack:** SQL migrations, Node `pg` migration runner, isolated native PostgreSQL integration tests, Mermaid ERD and HTML/SVG preview.

**Scope:** Implement all entities from the preceding design, including explicit cross-workspace case grants, classified notes/documents, immutable file versions, versioned billing, audit/outbox, and lifecycle policy/hold/deletion records. Legal retention periods stay configurable and unseeded. This does not implement cloud backups, authentication, payment gateways, scanning, or notification delivery.

## Tasks
- [ ] Bootstrap schemas/roles/context; normalized entity migrations and tenant-safe keys/indexes.
- [ ] RLS and column grants; checked security-definer helpers with pinned search paths and no public execution.
- [ ] Transactional quotas, owner protection, optimistic concurrency, document/lifecycle guards, audit/outbox and workspace onboarding.
- [ ] Checksummed, advisory-locked, transactional migration runner; isolated PostgreSQL tests and CI integration.
- [ ] ER diagram, schema dictionary, operational/security runbook, migration instructions and clean source packaging.
- [ ] Independent security review; full database and project verification.

## Contracts
- Files: `database/migrations/0001_bootstrap.sql` (root); `0002_identity.sql`, `0003_casework.sql`, `0004_operations.sql` (entity author); `0005_security.sql`, `0006_workflows.sql` (root).
- Runtime group roles: `case_diary_app` and `case_diary_service`, both NOLOGIN/NOSUPERUSER/NOBYPASSRLS. `case_diary_owner` is a distinct NOLOGIN migration/function owner, never granted to runtime logins.
- All UUIDs use `gen_random_uuid()`. Tenant tables use `PRIMARY KEY (workspace_id,id)` or natural composite keys, and composite foreign keys. Membership key `(workspace_id,user_id)`. Cases own one workspace; grants reference a recipient membership in another workspace.
- Ordinary requests require both settings. Context is trusted backend input, not a cryptographic authentication mechanism; direct untrusted SQL access is outside this model.
- Migration SQL is wrapped in a runner transaction; migration 0001 creates roles/schemas then subsequent files `SET LOCAL ROLE case_diary_owner`. No destructive down/reset default.
- Tests use actual PostgreSQL sessions and `SET LOCAL ROLE case_diary_app`/service; concurrency uses independent connections.

## Review focus
- Cross-workspace foreign keys, guessed IDs, missing context, pool reuse, expired/revoked grants and internal notes/files.
- Self-promotion, last-owner removal, plan/verification tampering and unsafe function grants/search paths.
- Concurrent last case/member seat, conflicting updates, duplicate events, failed transaction rollback.
- Immutable file versions, quarantine access, deletion holds and audit integrity.
- Migration reruns, checksum changes, transaction failures, schema/diagram completeness and fresh-source packaging.
