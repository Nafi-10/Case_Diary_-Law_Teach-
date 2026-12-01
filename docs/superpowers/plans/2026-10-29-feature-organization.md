# Feature Organization Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Independent page families may be split concurrently using superpowers:dispatching-parallel-agents.

**Goal:** Replace the four oversized page modules with feature folders containing one component per file, and separate section-guide copy into focused data modules.

**Architecture:** Route components retain their existing named exports and behavior, but main.tsx imports them directly from their feature folders. Shared pricing cards, FAQs, and dialogs have one owner and explicit imports. A small sectionGuides.ts registry preserves the existing route and audience lookup contract.

**Tech Stack:** React 19, TypeScript, React Router, Vite, Vitest.

**Spec:** The user's request to split Cases.tsx, Productivity.tsx, Workspace.tsx, Public.tsx and sectionGuides.ts by feature without changing the UI.

## Global Constraints

- Preserve all route paths, component props, copy, CSS classes, demo actions, and account behavior.
- Preserve the user's StartupScreen changes and the Vite client type declaration.
- No new runtime dependencies or broad styling changes.
- One component per new TSX file; shared noncomponent data belongs in TS files.
- Existing source files remain until the replacement imports are integrated.

## Review Focus

- Public and workspace pricing must use the same PlanCards implementation.
- Calendar and reminder routes must still share the reminder dialog.
- Case creation must resolve its own guide before generic case-detail matching.
- Personal team/profile guides and advocate guides must retain their distinct content.
- Sign-in/sign-up must remain without a footer; public and recovery layouts retain theirs.

## Tasks

### 1. Establish a baseline
- [x] Run the existing typecheck, tests, and lint; preserve the original modules for comparison.
- [x] Add resolver regression tests for direct routes, nested cases, trailing slashes, account overrides, and missing guides.

### 2. Split workspace features
- [x] Move Cases, CaseForm, CaseDetails and their helper components/data into src/features/cases/.
- [x] Move CalendarPage, ReminderModal, Reminders, Tasks, Documents, and Reports into their corresponding src/features/ folders; extract shared CaseSelect.
- [x] Move Team, Billing, PlanCards, Profile, Settings, and Help into their corresponding src/features/ folders. Keep FAQs in src/features/help/faqItems.ts.
- [x] Preserve existing component signatures and state transitions; prune unused imports.

### 3. Split public pages and guides
- [x] Move public layouts/landing/preview into src/features/public/, authentication/onboarding into src/features/auth/, Pricing into src/features/billing/, and LegalNotice into src/features/legal/.
- [x] Move each section's guide copy into src/data/sectionGuides/ with shared types and separate audience variants.
- [x] Retain getSectionGuide(pathname, account): SectionGuideContent | undefined in src/sectionGuides.ts.

### 4. Integrate and verify
- [x] Update main.tsx and every cross-feature import; remove the four obsolete aggregate page files.
- [x] Compare extracted component bodies and all guide payloads with the baseline.
- [x] Run tests, lint, forced typecheck, and the production build.
- [x] Smoke-test representative routes, pricing audiences, auth/footer boundaries, and a shared dialog.
- [x] Document the folder map and validation results.
