# Case Diary Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. The user explicitly requests implementation and independent design decisions.

**Goal:** Build the complete responsive Case Diary frontend for Bangladeshi advocates and common people.

**Architecture:** React + TypeScript + Vite with reusable CSS tokens and React Router. A context-backed in-memory development adapter owns records, with independent workspace data and no claimed backend persistence. Pure business functions centralize case filters, quotas, and validation.

**Spec:** User attachment `C:/Users/Kazi_Jawad/.codex/attachments/969b531d-a413-4ad9-9359-b9bbf39c7136/Pasted text.txt`.

**Global constraints:** Forest #123B32, gold #C8A96B, background #F6F7F4; Inter; Lucide icons; visible demo indicator. No fictional auth, payment, secure storage, notification delivery, or professional verification. No existing repository or backend was present. Local project delivery follows the user's repository/run-local request.

## Review focus
- Account switching must isolate personal and chamber data.
- Filter combinations and no-result states must recover cleanly.
- Hearing updates must append and retain previous records.
- Invalid forms and unavailable integrations must never claim successful server actions.
- Mobile cards, dialogs, navigation, focus, and overflow must remain usable.

## Tasks
- [x] Foundation: package/config, domain types, demo adapter, quota/filter/validation tests; run `npm test`.
- [x] Public/auth: landing, pricing, sign-in, registration, recovery, onboarding; validate forms and route links.
- [x] Core: application shell, both dashboards, case list, case creation/edit, detail tabs and hearing history; verify search, filters, append, edit.
- [x] Productivity: calendar views and agenda, reminders, document upload/preview/download, tasks, data-derived reports; verify local interactions.
- [x] Workspace: team and case access UI, plan selection/billing disclosure, personal/workspace settings, profile completion, help; verify per-account differences.
- [x] QA: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`; browser desktop/mobile inspection and workflow smoke checks; document limitations and run instructions.

## Decisions / progress
- Implementation stays in the user-selected empty workspace; there is no Git repository to isolate or preserve.
- Browser-memory data only. Demo resets on refresh; uploaded files are object URLs and never transmitted. Password inputs never reach persistence.
- Dashboard is the preview entry route; `/welcome` is the complete marketing entry.
- Tests target consequential domain behavior; styling and reversible visual changes receive browser checks.
