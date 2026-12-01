# Advocate-only Case Diary Implementation Plan

> **For agentic workers:** Use the assigned independent feature boundaries; root integrates and verifies all changes.

**Goal:** Remove the Common Person experience from the active product, retaining Advocate and chamber workflows in English and Bangla.

**Architecture:** The only active account type is `advocate`. Existing browser snapshots are validated and migrated atomically to an Advocate-only snapshot while retaining a separate recovery archive. Historical SQL migrations and records remain intact; a new migration retires personal provisioning and plans.

**Tech Stack:** Existing React, TypeScript, Vite, i18next, IndexedDB, PostgreSQL, Vitest, Playwright MCP.

**Spec:** User request in this conversation: "remove all common people from the project".

## Global Constraints

- Preserve existing unrelated changes, case types (including Family), and team permissions.
- User follow-up approved suggested monthly BDT plans for 1, 3, 5 and 10 staff members. Owner occupies one seat; client message recipients do not require staff accounts. Starter 499, Plus 999, Pro 1499, Max 2499; retain case allowances and Free. Client notification delivery remains a planned integration, with the limitation explicit in demo pricing. Append changed SQL plan versions without rewriting existing purchases.
- No new libraries, live deployments, credential changes, or destructive data migration.
- Legacy personal links cannot open or create a retired workspace.
- Current copy and guides must match both languages; prior report updates remain historical.

## Review Focus

- Existing personal-selected browser snapshot must open the original Advocate workspace without mixing records.
- Failed migration must preserve the original snapshot and uploaded file bytes.
- Stale callers must not select or update an unsupported account.
- Direct `/shared` and personal query links must lead to valid Advocate pages.
- Mobile sign-in, pricing and navigation must remain usable after removing audience controls.

## Tasks

- [x] Core: regression tests for snapshot migration and unsupported account access; removed personal demo/plans/types; implemented version 2 validation, database upgrade and atomic recovery archive.
- [x] Public UI: removed personal sign-in, onboarding, pricing, landing and About content; updated Bangla and responsive layouts; verified Advocate entry.
- [x] Workspace UI: removed personal navigation, branches and guides; redirected `/shared` to `/cases`; updated components and tests.
- [x] Database and docs: migrations 0007-0008, retirement/version-preservation tests, current ERD/reference material, all 21 PDF pages regenerated and visually inspected. Native SQL execution attempted but blocked by Windows Application Control; full DB suite remains required before deployment.
- [x] User follow-up: staff plans for 1/3/5/10 members including owner, suggested monthly prices, case-specific client alerts clearly labeled planned/demo; tested Pro seat cap and bilingual plan persistence.
- [x] Integration: journey fixtures/MCP diagnostics, lint/typecheck/unit/security/build/E2E checks, native English/Bangla desktop/mobile inspection and clean source ZIP. Database execution limitation recorded in verification and reference PDFs.
