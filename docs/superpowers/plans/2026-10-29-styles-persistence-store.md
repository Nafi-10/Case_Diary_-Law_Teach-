# Styles, Persistence and Store Implementation Plan

> **For agentic workers:** Use test-driven development for persistence/state behavior and dispatching-parallel-agents for independent CSS, storage-adapter, and consumer migrations.

**Goal:** Organize CSS by component, persist the demo locally, and isolate subscriptions and account-specific updates.

**Architecture:** Keep the existing visual theme using semantic stylesheets and centralized CSS variables. A stable external store exposes immutable snapshots to React through useSyncExternalStore. IndexedDB stores a versioned snapshot of both accounts, including document Blobs, behind an injectable asynchronous adapter; a memory adapter supports tests and alternative hosts.

**Spec:** User requests 3 (CSS sprawl), 4 (swappable local persistence), and 5 (focused store subscriptions and safe account updates).

## Contracts and decisions

- WorkspaceStorageAdapter has name/persistent properties and asynchronous load, save and clear methods. Version 1 snapshots contain account and both workspaces.
- Store creation has no storage side effects. An idempotent initialize operation hydrates before editable routes render. React context carries only the stable store instance.
- useWorkspace subscribes to named fields; useAccount and usePersistence subscribe independently. Notifications have their own subscription. useWorkspaceActions returns commands explicitly bound to the originating account.
- Writes are serialized and coalesced. Failed saves preserve edits and expose Retry; unreadable saved data remains untouched until an explicit reset replaces it.
- Reset atomically replaces both workspace snapshots and remounts route forms only after success. Failed reset leaves current edits available.
- Uploaded document bytes persist as Blobs. Object URLs exist only for previews/downloads and are revoked. JSON export remains explicitly metadata-only.
- Persistence is local to this browser and origin, not authentication, server sync or a backup. Product copy and Settings report actual storage status.
- No runtime state-management/CSS-framework dependency is needed. Existing UI, account permissions, quotas, routing, startup behavior and footer boundaries are retained.

## Review focus

- Rapid account changes and saved callbacks must not mutate the wrong workspace.
- Hydration, quota errors, blocked/unavailable storage and malformed/future-version snapshots must not silently destroy saved work or report false success.
- Save/reset races must not resurrect old data; file bytes must survive reopen and preview URLs must be released.
- Unrelated data, notification and persistence updates must not trigger unrelated selector subscribers.
- CSS reordering must preserve responsive layouts, semantic colors and component overrides.

## Tasks

- [x] Capture original styles and establish baseline checks.
- [x] Split CSS into semantic owners; centralize shared design tokens and replace the eight entry imports.
- [x] Test and implement IndexedDB/memory adapters and validation, including binary data and error handling.
- [x] Test and implement the store, selectors, serialized persistence, hydration, account commands and atomic reset.
- [x] Migrate every consumer to focused hooks and document Blob workflows.
- [x] Update persistence/status/reset UI and all outdated session-only copy.
- [x] Verify automated tests, lint, typecheck, formatting and production build.
- [x] Browser-check persistence after refresh, account separation, uploads, reset and desktop/mobile styling.
- [x] Perform an independent final review; document the architecture and package the updated source.
