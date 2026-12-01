# Case Diary

A responsive legal case-management experience for advocates and law chambers in Bangladesh. Built with React, TypeScript, Vite, Lucide, and locally bundled Inter and Noto Sans Bengali fonts.

<p align="center">
  <img src="docs/screenshots/dashboard-highlighted.jpg" alt="Case Diary dashboard showing hearings, case summaries, a calendar, and pending tasks" width="100%" />
</p>

## Why Case Diary matters

Important case details can end up scattered across notes, calendars, documents, and conversations. That can make it harder to see what needs attention next, keep a reliable history, or coordinate with the people involved.

Case Diary brings case details, hearing dates, chronological updates, related documents, reminders, and tasks together in one clear workspace. It is designed to make everyday case administration easier to follow, help people prepare for upcoming work, and give advocates and clients a more organized view of a case journey.

### Intended impact

- **A clearer picture of what is next:** hearing dates, reminders, and pending tasks are visible alongside case information.
- **Less fragmented record-keeping:** case details and chronological updates have a consistent place.
- **Better coordination:** chamber membership and case-specific sharing previews help legal teams work with the right case information.
- **More approachable legal administration:** plain-language guidance in English and Bangla helps advocates and chamber staff follow each workflow.

These are the goals of this product demonstration, not measured real-world outcomes. Case Diary is not legal advice and is not yet a production record system. Its sample workspaces and edits save locally in this browser.

## Project screenshots

<p align="center">
  <img src="docs/screenshots/cases-highlighted.jpg" alt="Case Diary case list with search, filters, hearing dates, and status labels" width="49%" />
  <img src="docs/screenshots/about-desktop.jpg" alt="About Case Diary page explaining the product's purpose and workflow" width="49%" />
</p>

<p align="center">
  <img src="docs/screenshots/public-pricing-advocates.jpg" alt="Case Diary pricing preview for advocates and law chambers" width="100%" />
</p>

## Run locally

Use Node.js 24.15+ in the Node 24 LTS line (tested on 24.19). Node 22.22.2+ in the Node 22 line and Node 26+ are also supported. These minimums include the component-test environment's requirements.

### Open the downloaded project in VS Code

1. Extract the ZIP completely. Open its inner `Case-Diary` folder in VS Code with **File → Open Folder**. This is the folder containing `package.json`.
2. Install Node.js if needed, then restart VS Code so its terminal can find `node` and `npm`.
3. Open **Terminal → New Terminal** and run the following commands from that project folder:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://127.0.0.1:5173/`.

Keep the terminal running while using the design; press **Ctrl+C** to stop the server. If port 5173 is already in use, Vite prints the alternative port it selected. Opening `index.html` directly is not supported; use the Vite URL.

On Windows, if PowerShell blocks `npm.ps1`, select a **Command Prompt** terminal in VS Code or use `npm.cmd ci` and `npm.cmd run dev`. No `.env` file, API keys or database setup is needed for this frontend demo. Internet access is needed for the first dependency installation. `node_modules`, build output and temporary files are intentionally excluded from the source ZIP; `npm ci` and `npm run build` recreate them. `package-lock.json` is included for reproducible installation.

### Optional checks and production preview

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm run preview
```

## Screens

| Area             | Routes                                                          |
| ---------------- | --------------------------------------------------------------- |
| Public website   | `/welcome`, `/pricing`, `/privacy`, `/terms`                    |
| Account previews | `/signin`, `/register`, `/forgot-password`, `/onboarding`       |
| Daily workspace  | `/` (dashboard), `/cases`, `/calendar`                          |
| Case workflows   | `/cases/new`, `/cases/:id`, `/cases/:id/edit`                   |
| Productivity     | `/reminders`, `/documents`, `/tasks`, `/reports`                |
| Administration   | `/team`, `/billing`, `/profile`, `/settings`, `/about`, `/help` |

The dashboard opens first for easy UI review. Case Diary has one Advocate / Law Chamber experience. Use the top-right account menu to open the advocate profile, visit the public website or leave the demo. The legacy `/shared` route redirects to `/cases`; case-specific sharing remains available.

Open `/signin` for one-click **Advocate** demo sign-in. No credentials are required. Public “Explore the demo” links lead to this page. Registration, onboarding and pricing offer only Advocate plans; old audience query parameters cannot select a retired account type.

Registration, the full month calendar, reports, and subscription overview use compact desktop layouts. Verified at 1920 × 945, 1366 × 680 and 1150 × 680 browser viewports. Smaller screens and browser zoom retain natural scrolling. Calendar dates open a paginated daily schedule; reports paginate growing lists; billing details and payment history open in a dialog.

## Design

Forest green `#123B32`, dark green `#0B2923`, restrained champagne gold `#C8A96B`, warm white `#F6F7F4`, and white bordered panels. Shared buttons, badges, forms, dialogs, tables, avatars, timelines, and calendar components maintain consistency. Mobile navigation collapses, case tables become cards, and the calendar becomes an agenda. Keyboard focus, reduced-motion preferences, semantic forms, native modal focus containment, and keyboard tab navigation are supported.

## বাংলা / English

Use the **English / বাংলা** selector in the workspace header, public website, or account pages. Your explicit choice is saved for this browser and survives reload. On a first visit, Case Diary uses the first supported language in your browser preferences, with English as the fallback. A blocked preference store still allows switching for the current tab. A failed language switch keeps the previous selection. If a Bangla catalog fails during startup or navigation, affected text falls back to English and the selector offers **Retry translations**; recovery keeps current forms and drafts mounted.

Navigation, forms, validation, pricing, reports, help, About, footers and all 17 section guides have Bangla translations. Bangla uses locally bundled Noto Sans Bengali, Bengali digits for displayed counts/prices and Gregorian dates, and Bangladesh time. Native date/file pickers and browser-generated validation messages follow browser/OS settings.

Changing language preserves drafts and the underlying records. Names, court names, case identifiers, notes, uploaded filenames, audit text and existing sample content remain as entered; the app does not machine-translate legal records. Canonical status/type/role values and ISO dates remain stable internally. Commercial tier names such as Plus and Max remain unchanged.

Translations use `react-i18next` in `src/i18n/`. English source phrases are fallback keys; Bangla JSON catalogs live in `src/i18n/locales/bn/`, split into 18 namespaces and loaded on demand. Use `useTranslation("feature")`, translate option labels while retaining their original `value`, and interpolate complete sentences rather than concatenating translated fragments. Use `formatNumber`/`formatCurrency` from `src/i18n/format.ts` and the existing `formatDate`/`formatTime` helpers for display; never use display-formatting helpers for stored values. Add new keys to the owning Bangla catalog. The catalog tests check namespaces, static translation calls, placeholders and guide coverage; unknown future keys fall back to readable English.

## Working local interactions

- Create and edit cases, validate required/duplicate fields, close/archive with confirmation, and preserve case history.
- Append hearing updates, show the next date, and format timestamps in Bangladesh time.
- Search, combine filters, sort, paginate, reset filters, and export cases to CSV with spreadsheet-formula protection.
- Browse month/week/day calendars and follow case links. Create and complete reminders and tasks.
- Save uploaded sample documents in IndexedDB, validate type and 10 MB size limits, filter files, switch grid/list, preview supported files, and download after refresh. Word files offer download instead of pretending to preview.
- Calculate reports from the current workspace records and export JSON.
- Prepare local invitation drafts, preview roles and case scopes, and enforce demo seat allowances.
- Change demo plans, calculate owning-workspace case usage, preserve records after downgrades, and restrict additional owned active cases when over the allowance. Shared cases do not count twice. Existing case edits stay available.
- Save profile/workspace/preference edits on this device, export metadata, and reset the Advocate demo workspace through Settings.
- Validate registration, password strength, confirmation, and consent before previewing tailored onboarding.

## Demo subscriptions - 1 December 2026

| Plan    | Monthly BDT | Staff seats (owner included) |                                Active cases |
| ------- | ----------: | ---------------------------: | ------------------------------------------: |
| Free    |           0 |                            1 |   1 (3 after qualifying profile validation) |
| Starter |         499 |                            1 | 30 (50 after qualifying profile validation) |
| Plus    |         999 |                            3 |                                         150 |
| Pro     |       1,499 |                            5 |                                         500 |
| Max     |       2,499 |                           10 |                                       2,000 |

Starter suits an individual advocate. Chamber plans support juniors and staff with separate logins and assigned access; the owner and pending invitation drafts count toward the total. Prices are suggested demo terms. No payment is collected. Existing records stay visible after a downgrade, while new cases or invitations respect the selected allowance.

Every plan previews the intention to notify the respective client when an advocate or junior updates their case. Client message recipients will not require staff accounts or consume staff seats. Client notification delivery is **not implemented**; the backend needs verified contacts, consent, case-recipient authorization and delivery status before this can send real messages. The current SQL notification recipient references chamber membership; external client contacts require a later migration.

## Demo boundaries and required integrations

**This is a frontend demonstration, not a production legal-record system. Use sample information only.**

Records, preferences, the selected account, and uploaded document bytes persist in IndexedDB for this browser and origin. They survive refresh and development hot reloads. Nothing is sent to a server or synchronized across devices. Profile proof/image controls retain selected filenames only; they do not submit or validate evidence. No passwords are stored or logged.

The header and footer report loading, saving, saved, or failed storage status. If a write fails, edits remain usable in the current tab and Settings offers Retry saving. If saved data cannot be read or has an unsupported version, the app preserves that saved copy and uses temporary sample records; an explicit reset can replace it. Settings → Data & privacy exports record metadata and resets the Advocate workspace, including its uploaded files. JSON export does not include file bytes; download documents separately. A legacy snapshot recovery archive is retained across normal resets.

Browser storage can be cleared or evicted and is not a backup or an access-control boundary. Wait for **Saved on this device** before closing a tab. Different origins (for example `localhost` and `127.0.0.1`, or different ports) have separate data. Use one editing tab at a time: concurrent tabs do not merge edits and the last saved snapshot wins.

| Integration                      | Current behavior                                                                  | Needed for production                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Email/password authentication    | Validation and explicit unavailable state                                         | Identity backend, verified email, secure sessions, recovery, and rate limiting                                    |
| Google authentication            | Not offered in the current demo                                                   | OAuth provider, callback and server-side token handling; verified account linking                                 |
| Data and files                   | Versioned IndexedDB snapshot; replaceable memory adapter; uploaded document Blobs | Server database, private object storage, authentication/access enforcement, sync, retention, recovery, audit logs |
| Team access                      | Local drafts and role/scope preview                                               | Invitations, individual authentication, workspace/case authorization enforced on server                           |
| Notifications                    | Local entries and preference preview only                                         | Email/SMS/push providers and scheduled delivery                                                                   |
| Billing                          | Demo plan selection only; no transactions or renewal date                         | Payment gateway, subscription lifecycle and webhook handling                                                      |
| Professional verification        | Incomplete, never automatically verified                                          | Enrollment verification process and proof validation                                                              |
| Profile bonus                    | Required fields displayed; never locally awarded                                  | Trusted validation result through `bonusEligible`, independent of professional status                             |
| Production legal/support content | Clearly marked preview notices                                                    | Reviewed privacy/terms, contact channels and retention policy                                                     |

Prices and allowances are centralized in `src/domain.ts`. Domain types are in `src/types.ts`; demo records and date helpers live in `src/data/`. The public store hooks are exported from `src/store.tsx`, their implementation lives in `src/state/`, and storage adapters live in `src/storage/`. The client-side quota/role logic is a UI preview, never a security boundary.

## Source organization

`src/main.tsx` mounts the app; `src/routing/` defines public, account and workspace routes with `React.lazy`. Layouts and feature pages load on demand. Nested `Suspense` boundaries keep navigation available while a page loads, and a failed chunk offers a reload action. The shared Brand component lives independently from the workspace shell, so public and account pages do not pull in workspace navigation. Related helpers and data stay alongside their feature.

| Folder                                           | Responsibility                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `src/features/cases/`                            | Case list, details, creation/editing form, hearing date and case defaults                          |
| `src/features/calendar/`, `reminders/`, `tasks/` | Calendar, shared reminder dialog, reminders and tasks                                              |
| `src/features/documents/`, `reports/`            | Document management, document helpers and practice reports                                         |
| `src/features/billing/`                          | Workspace billing, public pricing and their shared plan cards                                      |
| `src/features/team/`, `profile/`, `settings/`    | Members, role descriptions, profile and workspace settings                                         |
| `src/features/help/`                             | Help page and FAQs shared with the public website                                                  |
| `src/features/public/`, `auth/`, `legal/`        | Landing page, public layout, demo sign-in/setup/onboarding and legal notices                       |
| `src/components/`                                | Reusable UI, app shell, footer, guide disclosure and shared case selector                          |
| `src/data/sectionGuides/`                        | One guide data file per Advocate section and shared types                                          |
| `src/state/`                                     | Immutable workspace snapshots, account-bound commands, focused subscriptions and React integration |
| `src/storage/`                                   | Storage contract, IndexedDB/memory adapters, version/schema validation and adapter tests           |
| `src/styles/`                                    | One CSS entry, shared design tokens, component styles, layouts and feature styles                  |
| `src/routing/`                                   | Lazy route registries, loading/error boundaries and route behavior tests                           |
| `src/i18n/`                                      | Language preference, lazy Bangla catalogs, locale formatting, switcher and translation tests       |
| `src/test/`                                      | Shared component-test fixtures and browser-platform setup                                          |
| `tests/e2e/`                                     | Playwright production-build journeys on desktop and mobile Chromium                                |
| `scripts/`                                       | Clean source ZIP packager and archive-content regression test                                      |

`src/sectionGuides.ts` is the small route-to-guide registry. Its resolver handles case detail/edit routes. `src/pages/` retains the standalone Dashboard and About pages. Edit guide wording in its data file; register a new guide in the registry.

## PostgreSQL database

The backend schema is supplied separately in [`database/`](database/README.md). It contains versioned migrations, tenant-safe foreign keys, forced row-level security, workflow triggers, an ER diagram, and an isolated integration test suite. Open [`database/ERD.html`](database/ERD.html) for the offline interactive diagram, or [`database/ERD.md`](database/ERD.md) for the data dictionary. The frontend continues to use the demo adapter; an authenticated backend API must be connected before it can use PostgreSQL.

After `npm ci`, run `npm run test:db` to validate the schema in a temporary native PostgreSQL instance. To migrate a dedicated PostgreSQL 17+ database, set the server-only `DATABASE_URL` and run `npm run db:status` followed by `npm run db:migrate`. See the database guide for administrator permissions, separate runtime logins, connection context, backups, and worker responsibilities. Never put this URL in a `VITE_` environment variable.

## Browser debugging and security review

Open this folder in VS Code and run `npm ci` and `npx playwright install chromium` once. The workspace registers **Playwright** for inspecting the local application and **Context7** for public library documentation. Start either through **MCP: List Servers**. For a browser session, run `npm run dev` and ask the assistant to open a local route, inspect its console and identify failed requests. For a documentation question, give the library name and installed version.

| Command                     | What it verifies                                                                                                                    |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `npm run mcp:check:browser` | Builds the frontend, opens an isolated preview on port 4175 and inspects the sign-in page through the actual Playwright MCP server. |
| `npm run mcp:check:docs`    | Contacts Context7, resolves Vite and requests a public documentation example. Internet access is required.                          |
| `npm run security:check`    | Runs the local security checks for the demo. Review changes with the [project VibeSec skill](.github/skills/vibesec/SKILL.md).      |

The project uses the free BehiSecc VibeSec secure-coding skill as the basis of its local review instructions. The [MCP guide](tooling/mcp/README.md) covers VS Code, project-scoped Codex configuration and troubleshooting. Use sample data in diagnostic browser sessions.

## Engineering PDFs

| Report                                                                                     | When to use it                                                                          |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| [Database architecture and ER diagrams](docs/reports/Case-Diary-Database-Architecture.pdf) | Map a finalized UI flow to tenant-owned records, keys and backend operations.           |
| [Security review](docs/reports/Case-Diary-Security-Review.pdf)                             | Check the implemented controls and the work required before handling real client files. |
| [Context7 field guide](docs/reports/Case-Diary-Context7-Guide.pdf)                         | Look up a versioned library API and verify the answer against this project's tests.     |

Each report has a dated **New update** and **Previous update**. Downloaded copies work offline. The [maintenance guide](tooling/reports/README.md) describes how to regenerate them and detect changes after UI or schema revisions.

## Store and persistence architecture

React context provides a stable store instance. `useWorkspace("cases", "profile")` selects only those fields; `useAccount()` and `usePersistence()` subscribe separately. A cached selection drives `useSyncExternalStore`, so task, toast or saving-status changes do not notify a cases-only subscriber. `useAppActions()` is stable and does not subscribe to data. `useWorkspaceActions()` binds commands to the Advocate workspace and rejects unsupported account types at runtime. Functional updates receive its latest state. Keep updates immutable so field references accurately signal changes.

The provider waits for hydration before mounting editable pages. Initialization is idempotent under StrictMode. Saves run serially and coalesce subsequent changes; successful reset atomically replaces the Advocate workspace and remounts route forms to discard stale drafts. Failed saves and resets retain current edits.

`WorkspaceStorageAdapter` exposes `name`, `persistent`, `load()`, `save(snapshot)` and `clear()`. A version-2 snapshot contains only the Advocate workspace. `createIndexedDBStorage()` opens database `case-diary-demo` at schema version 2, object store `workspace`, key `snapshot`. A valid version-1 snapshot is archived under `snapshot-v1-archive` in the same transaction that activates its existing Advocate records. Retired records and uploaded Blobs remain in this recovery archive; they are never merged into the Advocate workspace. Archive conflicts or malformed records abort migration without overwriting either copy. Older app versions cannot reopen the database at schema version 1. Ordinary saves and resets preserve the archive; explicit adapter `clear()` removes all local records. Previews/downloads create temporary object URLs and revoke them when finished.

To replace persistence, create an adapter once and pass it to `<StoreProvider storage={adapter}>`. For an intentionally temporary demo or tests, use `createMemoryStorage()` from `src/storage/memoryStorage.ts`. It implements the same asynchronous contract and reports **This tab only**. A server-backed adapter can implement the same boundary, but authentication, authorization and conflict resolution still belong on the server.

## Styling architecture

`src/main.tsx` imports `src/styles/index.css`. Shared colors, record-status tones, typography, spacing, radii and shadows are CSS variables in `src/styles/tokens.css`. Styles belong to `components/`, `layout/`, or `features/`, with responsive variants beside their owner. The eight old global entry files, including `compact.css`, have been removed. See `src/styles/README.md` for cascade conventions; add future styles to their owner rather than creating another global override sheet.

## Verification

`npm test` runs the domain, guide, persistence, store, packaging, i18n and React Testing Library suites. Component tests exercise case validation/create/edit, combined filters and pagination, document uploads/validation/preview, and lazy loading/error recovery using the real store and a memory storage adapter. Language tests cover catalog completeness and interpolation, preferences, number/date formatting, validation messages, draft preservation and failed translation downloads with retry. `npm run test:components` runs only the component suites; `npm run test:watch` watches the full Vitest suite.

Install the browser once, then run automated end-to-end journeys:

```sh
npx playwright install chromium
npm run test:e2e
```

On Linux, use `npx playwright install --with-deps chromium` to install browser system dependencies too. `test:e2e` builds the app and starts a production preview at `http://127.0.0.1:4175`; that port must be free. Tests use fresh, isolated browser contexts and do not use your normal demo browser data. Desktop and mobile Chromium projects cover demo sign-in, case creation and filters, file upload/refresh/download, Advocate-only entry, legacy-link redirects and reset, public pricing, footer/guide behavior, and deferred route chunks. Bangla journeys also exercise browser-language detection, saved preferences, pricing and registration, translated guides, header layout, and case drafts/records across language changes and refresh. `npm run test:e2e:ui` opens the interactive runner. Failure traces and screenshots are written to ignored `test-results/` and `playwright-report/` directories. Open the HTML report with `npx playwright show-report`.

GitHub Actions in `.github/workflows/ci.yml` runs lint, typecheck, all Vitest tests, build, and source packaging. A separate job installs Chromium and runs the browser journeys. The workflow uploads the clean source ZIP and retains browser failure reports. It runs after the project is pushed to GitHub; local verification does not imply a hosted CI run. Additional verification history is in `docs/verification.md`.

## Formatting and source distribution

`.prettierrc` defines two-space indentation, double quotes, semicolons and LF line endings. Run `npm run format` to format supported source files; `.prettierignore` excludes generated output and local planning files.

```sh
npm run package:source
```

This creates `deliverables/Case-Diary-Source.zip` containing an inner `Case-Diary/` folder. The packager explicitly selects source, public assets, tests, package/lock files, configuration, CI, README and supporting documentation/screenshots. It excludes dependencies, build output, logs, TypeScript build caches, nested ZIPs, `.env` files, local scratch files and `docs/superpowers/` planning documents, independently of `.gitignore`. It verifies every archived file against its original bytes. Regenerate the ZIP after source changes; do not ZIP the whole working directory.

Public pricing shares the forest-and-gold cards used in billing, with full feature lists for the five Advocate plans and responsive five-, three-, two-, and one-column layouts. Case lists use light sage (Active), champagne (Pending), blue (Closed), and stone (Archived) with text badges, a status guide, and labeled hearing-date highlights. The same meaning carries through to mobile case cards.

The shared record palette also covers dashboard/document tables and document, member, task and reminder lists. Document tables become labeled cards on phones. `/about`, available immediately after Settings, presents the product story from the supplied product brief and the supplied founder portrait in a responsive green-and-gold layout.

Workspace sections and public pricing have collapsible guides explaining their purpose, how to use the controls, and their benefits. The full footer appears beneath page content throughout the workspace and public website, plus recovery and onboarding. Sign-in (`/signin`) and sign-up (`/register`) use the focused account layout without the project footer.

For deployment, host `dist/` with a fallback to `index.html` for client-side routes. No site has been deployed and no external service credentials are required for the demo.
