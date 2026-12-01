# Verification — 28 October 2026

**Current release:** see the 1 December 2026 entry at the end of this log. Earlier entries describe historical product behavior, including the retired Common Person experience.

## Automated checks

- `npm test`: 12 tests passed.
- `npm run lint`: passed with no errors.
- `npm run typecheck`: passed.
- `npm run build`: passed, production assets generated in `dist/`.
- Dependency audit after upgrading the test runner and installing the formatter: 0 vulnerabilities reported.

The tests first reproduced the consequential business-rule issues, then passed after the fixes. They cover case filters, append-only hearing history, both plan tables, validated bonus eligibility, registration validation, owning-workspace quotas, file validation, safe CSV export, edits after downgrades, and dates at the UTC/Bangladesh midnight boundary.

## Browser checks

Verified in the Codex in-app browser against the local Vite server:

- Created a fictional case and opened its detail workspace; case counts updated.
- Added a hearing entry using the native date picker; next date and chronological history updated.
- Created a reminder, completed it, and confirmed it moved to the Completed tab.
- Switched to Common Person; chamber-only test records were absent and the owning-workspace allowance excluded the shared case.
- Confirmed the personal profile and personal onboarding omit Bar Council fields.
- Opened a labeled sample document preview.
- Uploaded `docs/sample-upload.txt` through the file chooser and opened its local preview.
- Filled a valid sample registration, confirmed the onboarding action became enabled, and opened the tailored personal onboarding screen. No real registration occurred.
- Inspected desktop dashboard and public landing page screenshots.
- Checked the dashboard and 21 other main routes at 390 px with no document-level horizontal overflow.
- Checked dashboard, cases, calendar, billing, landing, and pricing at 320 px, 768 px, and 1280 px with no document-level horizontal overflow.
- Confirmed the closed mobile sidebar is hidden, removing it from keyboard/screen-reader navigation.

The native date picker was used for the browser date test because this browser adapter’s programmatic `fill` did not commit date-input values. Human date-picker selection correctly updated the controlled form.

Source reformatting during development temporarily invalidated hot-reload context identities. Fresh navigations after edits rendered correctly; these were development refresh errors rather than errors in the built artifact. Changes intentionally reset after browser refresh.

## Independent review

A read-only review identified and resolved three issues:

1. Quota checks now apply only when increasing the owning workspace’s active-case usage. Shared and existing active cases remain editable after a downgrade.
2. Closed mobile navigation is hidden rather than merely translated offscreen. Escape returns focus to the menu trigger.
3. Hearing timestamps are converted to Asia/Dhaka before deriving their displayed and updated date.

No production backend, identity, authorization, notification, verification, or payment integration was represented as tested. Those services do not exist in this workspace. See `README.md` for the integration boundary and setup instructions.

## Preview artifact

`docs/screenshots/dashboard.jpg` records the finished dashboard. The local preview starts at `/`; the public website is at `/welcome`.

## Compact UI and reference pricing update — 29 October 2026

- `/signin`: one-click Common person and Advocate demos open the correct isolated workspace without credentials. Public demo links now lead here.
- `/register`: all fields, consent, action and footer fit at 1366 × 680. A valid sample registration enabled Continue to profile setup and opened personal onboarding without Bar Council fields.
- `/calendar`: all 42 cells fit within the viewport, including the bottom week. Month navigation and Schedule/Deadlines controls work. Growing lists paginate, with contained overflow for unusually long content.
- `/reports`: four panels, filters and export remain visible; status filtering, reset and hearing pagination work. Two edited sample cases produced five assigned advocates (including a long name); both pages and pagination stayed inside the panel without overlap.
- `/billing`: all five plans fit at 1920 × 945, 1366 × 680 and 1150 × 680. Details dialog, plan-selection confirmation and demo plan change work. Downgrade warnings reuse the compact notice and preserve records. Personal cards also fit at 1366 × 680.
- Follow-up reference design: dark forest plan panels, champagne-gold recommendation treatment and diagonal ribbon, raised center card, features followed by button and price. Current-plan controls remain readable and disabled; other cards still open plan confirmation.
- Mobile views checked at 390 × 844 without horizontal page overflow. Vertical scrolling remains available for readable small-screen content; short desktop windows below 680px also use natural flow.
- Independent review identified two layout problems (narrow desktop pricing columns and growing advocate list clipping); both were fixed and checked in the browser.
- Existing automated suite: 12/12 passed. Lint and TypeScript/Vite build run after final styling changes.

New screenshots: `signin-compact.jpg`, `register-compact.jpg`, `calendar-compact.jpg`, `reports-compact.jpg`, and `billing-reference.jpg` under `docs/screenshots/`.

## Public pricing and case table refinement — 29 October 2026

- Both public pricing audiences now use the shared forest-and-gold reference cards. Full feature lists and existing prices remain intact; Plus and Family retain the gold recommendation treatment.
- Verified the audience toggle and registration links: Plus opens `type=advocate&plan=Plus`; Family opens `type=personal&plan=Family`.
- Inspected pricing at 1366px desktop and 320/390/768px responsive widths. No document-level horizontal overflow; card text and buttons remain within their cards. Phone buttons are 46px tall and cards stack in one column. The decorative ribbon is intentionally clipped to its card.
- Case table rows and mobile cards share pastel status colors with a text legend and badges. Active, Pending and Closed rows were inspected; Archived correctly displayed the empty state in the seed dataset.
- Hearing chips show Today, Tomorrow and days within the next week. Closed cases have no urgency labels. Unit tests cover the seven-day/month boundary, past dates, missing/invalid dates and closed/archived cases.
- Verified status filtering, reset, search with no matches, and clearing filters. Case views fit horizontally at 320/390/768px; mobile court, date and sort controls remain readable, and all five status tabs fit at 320px.
- Confirmed billing still displays all five cards with no page scrolling at 1366 × 680 after the shared component change.
- `npm test`: 15/15 passed. Final `npm run lint` and TypeScript/Vite production build passed. No browser console errors were captured in the final pricing check.
- Saved previews in `docs/screenshots/`: `public-pricing-advocates.jpg`, `public-pricing-personal.jpg`, `public-pricing-mobile.jpg`, `cases-highlighted.jpg`, and `cases-mobile.jpg`.

## Shared table colors and About Case Diary — 29 October 2026

- Centralized the light status palette in `src/records.css` and applied it to every actual table: cases, dashboard recent cases, and document list. Equivalent document cards, mobile recent cases, members, tasks and reminders use the same palette with text labels.
- Added `actionHighlight` and `ActionStatus`. Completed records take precedence over overdue dates; past-due actions use soft rose, due-today actions champagne, scheduled actions blue, and completed actions sage. Two new tests cover these transitions and date boundaries; all 17 tests pass.
- Browser-checked task and reminder completion: the badge and background change together. Reset the task test; demo records reset on navigation reload as documented.
- Document list becomes labeled cards at phone widths, retaining document/category/case/uploaded/actions. Preview dialog works at 320px. Filters, long member details and role selectors stay inside the layout.
- About is located directly after Settings and before Help for both account types. Sidebar click, mobile navigation close, section anchors and FAQ expansion work. Content is adapted from the supplied DOCX; implementation claims are bounded to the demo. The parent-brand information links to the official firm site.
- Added the user-supplied portrait of Advocate Md. Masum Billah unchanged as a local asset. It appears in an arched gold frame with an accessible description and founder caption. Verified the image loads at its source width of 450px and stacks cleanly on mobile.
- Checked About and portrait at 1366/768/390/320px, document list at desktop/390/320px, tasks/reminders at 320px, and dashboard/team/cases at 320/768px. No document-level horizontal overflow. Desktop billing and the expanded sidebar still fit at 1366 × 680.
- Fresh read-only review found no significant issues; dashboard status labeling and final-card borders were polished following the review. Lint and TypeScript/Vite build passed.
- Saved `about-desktop.jpg`, `about-mobile.jpg`, `about-founder.jpg`, `about-founder-mobile.jpg`, `documents-highlighted.jpg`, `documents-mobile.jpg`, and `dashboard-highlighted.jpg` in `docs/screenshots/`.

## Section guides and project footer — 29 October 2026

- Added a contextual guide above every workspace section, including case creation, details and editing. Public pricing also has a guide. Personal profile and family-member wording matches the selected account. Each guide includes purpose, three detailed steps, benefits and a relevant demo note.
- Native disclosures are keyboard operable and reset on route/account changes. Three columns become two on tablets and one on phones. Expanded content uses natural page flow.
- Added a forest-green and gold project footer with product/help links, parent-brand attribution and demo information. Workspace footer is expandable; the public website shows the full design.
- Verified every sidebar route, case route precedence, personal account guides, pricing audience toggle, footer navigation and keyboard expansion. Checked widths 320, 390, 768, 1100 and 1366px without horizontal overflow in the added components.
- Calendar, reports and billing remain 680px tall at a 1366×680 viewport with guides/footer collapsed. Main content ends before the footer. Billing may grow naturally on narrower desktop widths; open guides and footer never overlap the workspace.
- Reports show two overdue/hearing entries per page, with all remaining results available through existing pagination. Billing header actions wrap on mobile, with a 44px cancellation button.
- Independent review found no structural blockers. Corrected three guide-copy discrepancies against the actual controls and report metric.
- Final verification: 17 tests passed, lint passed, production build passed. Screenshots: `section-guide-desktop.png`, `section-guide-mobile.png`, `project-footer-desktop.png`, `footer-mobile.png`. Browser viewport restored.

## Always-visible footer — 29 October 2026

- Removed the footer disclosure and its toggle styles. The full forest-green/gold footer now renders directly on workspace, public, sign-in, registration, recovery and onboarding routes.
- Workspace footer follows the main content as a separate block, preserving the compact work area while allowing the full footer to appear below it in normal page flow. Section guides remain closed by default and keyboard-collapsible.
- At 1366×680, calendar, reports and billing content ended at 672px and the footer began at 680px, without overlap. Expanded billing guidance also left the footer below the content.
- Checked all four account routes and all four public routes at 390px: one footer each, no disclosure and no horizontal overflow. Verified the workspace footer at 390px, and guide open/close behavior plus 44px footer links at 320px.
- TypeScript check, all 17 tests, lint and production build passed. Saved `footer-visible-desktop.png` and `footer-visible-mobile.png`. Restored the viewport and dashboard.

## Account footer adjustment and source handoff — 29 October 2026

- Sign-in and registration now render outside the footer-bearing account layout. Browser checks confirmed zero project footers on `/signin`, `/register` and `/register/`; recovery and onboarding still each have one footer.
- Kept the existing compact account design and inline privacy/terms links. Saved `signin-no-footer.png` as a visual check.
- Updated README with extraction, VS Code folder selection, Node/npm setup, Windows terminal guidance, dependency installation and localhost commands. The source package includes code, assets, tests, configuration, lockfile, documentation/screenshots and the supplied product brief; generated dependencies, builds and logs are excluded.
- All 17 tests, lint and production build passed before packaging.

## Feature organization — 29 October 2026

- Replaced `pages/Cases.tsx`, `Productivity.tsx`, `Workspace.tsx`, and `Public.tsx` with feature folders. The extracted code contains 27 component files (one component per TSX file), including the shared case selector. Supporting defaults, document helpers, role descriptions, and FAQs live in separate TS files.
- Billing and public pricing import the same `features/billing/PlanCards.tsx`; calendar and reminders import the same `features/reminders/ReminderModal.tsx`. The public website and Help share `features/help/faqItems.ts`.
- Moved guide copy into 20 section/audience data modules under `data/sectionGuides/`, with shared types. `sectionGuides.ts` is now a 63-line registry/resolver. All guide payloads match the original for both account types.
- Compared all 33 extracted component/helper declarations against the original using format-insensitive emitted-JavaScript ASTs. Verified one component per new TSX file and unchanged route/startup code. An independent review also checked all 364 import bindings and found no actionable issues.
- Added 23 regression checks for direct guide routes, creation/detail/edit precedence, trailing slashes, personal team/profile overrides, and routes without guides. All 40 tests pass; forced typecheck, ESLint, formatting checks, and the production build pass.
- Browser smoke checks passed for advocate demo entry, case list/new/detail/edit, calendar and its reminder dialog/case selector, documents, reports, billing, public pricing for both audiences, registration plan handoff, landing, recovery, onboarding and privacy. Personal demo entry retains Family & Members and My Profile with matching guides. The pricing guide expands; sign-in/registration have no project footer, while workspace/public/recovery/onboarding retain theirs. No browser console errors were reported during the final route checks.
- No CSS, component behavior, route paths, startup-screen behavior or guide copy was changed. Existing demo limitations remain as documented. The README now maps feature ownership; the refreshed source archive excludes dependencies, build output, temporary comparison files and logs.

## CSS ownership, local persistence and focused store — 29 October 2026

- Replaced the eight root CSS imports with `styles/index.css`. The 39 stylesheets now have component, layout or feature owners; the largest is About at 684 lines. Centralized 89 design tokens for branding, light status colors, typography, spacing, radii and shadows. Structured verification preserved all 1,766 selector rules, 4,641 selector-level declarations and 1,141 per-selector sequences after token expansion.
- Browser comparison measured every visible non-SVG element's geometry plus display, position, text/background colors, typography, spacing, radius and grid columns on cases, calendar, reports, billing, public pricing, registration and About. All 14 page/viewport combinations match the original CSS at 1366×680 and 390×844. Two mobile cascade differences (sidebar search display and pricing top padding) were identified and fixed by grouping related rules under the same owner. A further 132 responsive cascade comparisons pass. Documents, calendar, pricing and Data & privacy also have no horizontal overflow at 320px.
- Added injectable IndexedDB and memory adapters with a versioned, validated snapshot of both account types and uploaded document Blobs. Storage tests verify reload/cloning, binary content, invalid data and unknown versions, clearing, browser denial, blocked open, connection cleanup and transaction failures.
- Replaced the changing whole-workspace context value with a stable external store. Components subscribe to named workspace fields, account, persistence status or toast independently. Commands explicitly target their originating account and receive its latest data. Unit tests cover account switches with captured callbacks, functional updates, idempotent hydration, serialized saves, quota failures/retry, unreadable data preservation, reset races/failure retention and selector isolation.
- Added actual persistence status to the header/footer and Settings, retry controls for write failures, and explicit reset of both accounts. Updated demo, help, guide and legal-preview copy. Memory-adapter messaging now describes intentional temporary storage and does not offer an ineffective retry. Profile-image/proof selections remain filenames only; JSON exports explicitly exclude file contents.
- Browser-tested workspace-name edits through refresh, then restored the original name. In an isolated test origin on port 5174, uploaded a generated TXT file, refreshed, reopened its preview, downloaded identical contents, changed account type and refreshed, and reset both workspaces. Reset remounted the settings form and remained effective after another refresh; uploaded test data was gone while original samples remained. No browser console errors during this flow. The test tab/server are temporary; the main app remains on port 5173.
- Independent state/persistence review found no blocking correctness issues; its memory-mode wording finding was corrected. Automated suite: 101 tests (40 existing/domain/guide, 48 storage, 13 store). Typecheck, lint and production build pass. Saved `screenshots/persistent-workspace-settings.png`; restored the normal viewport.
- Browser-local persistence is not server sync or backup. Concurrent tab editing is not merged; last saved snapshot wins. Users should wait for the saved indicator before closing and retain separate document copies. The adapter contract and style ownership conventions are documented in README.

## Lazy routes, automated journeys and source distribution — 29 October 2026

- Public, account and workspace layouts and feature pages now use `React.lazy` with nested `Suspense` boundaries. Workspace navigation stays mounted while a page chunk loads. Failed chunk requests show an accessible reload action. Hash scrolling waits for lazy content. Shared branding no longer imports the workspace shell; the root startup screen and footer rules are preserved.
- Vite 6.4.5 production entry JavaScript decreased from 480.24 kB (143.06 kB gzip) to 300.18 kB (96.22 kB gzip), a 37.5% raw / 32.7% gzip reduction. These are entry-file sizes; route and shared chunks add bytes when visited, not a claim about total application size or measured loading time.
- React Testing Library adds 13 component scenarios for case validation/duplicates/create/edit/quota, combined filters/pagination/shared cases, and upload type/size validation, case/category association, preview and document filtering. Tests use the real store and injectable memory adapter; only missing browser-platform APIs are emulated in jsdom. Three route-boundary tests verify loading, preserved layout state, rejected-chunk recovery and deferred anchor scrolling.
- `npm test` passes all 118 tests across nine files, including the clean-archive regression. ESLint and forced TypeScript checks pass. Packaging exercises filesystem and ZIP compression with a 30-second integration-test allowance rather than the five-second unit-test default.
- Playwright passes 12 production-browser tests: six journeys on desktop Chromium (1440 × 900) and mobile Chromium (Pixel 7). Coverage includes advocate sign-in, creating/filtering/reloading a case, uploaded file bytes surviving reload and download, separate account edits and reset, pricing audiences and footer-free account pages, collapsed guides and horizontal layout, and deferred workspace/form chunks with usable navigation while loading. Tests run on isolated origin `127.0.0.1:4175` and fresh contexts. Firefox/WebKit are not covered by this suite.
- Added `.prettierrc`, generated-output ignores and GitHub Actions jobs for lint, typecheck, Vitest, build, clean packaging and browser journeys with failure artifacts. Local checks have run; the hosted workflow will run when these files are pushed to GitHub.
- `npm run package:source` builds a verified source ZIP from an explicit allowlist. It excludes `node_modules`, `dist`, logs, TypeScript build cache, nested deliverable ZIPs, scratch/test reports, environment files and `docs/superpowers`. The archive contains the source, assets, lockfile, tests, tooling, CI and supporting documentation needed to reopen the project in VS Code.

## Bangla and English interface — 29 October 2026

- Added a persistent English/বাংলা selector to workspace, public and account headers. Explicit choices override browser language; unsupported languages fall back to English. Blocked preference storage allows a tab-only choice. Language preference stays separate from the IndexedDB workspace snapshot.
- Added 18 lazy Bangla catalogs covering shared controls, dashboard, cases, documents, calendar, reminders, tasks, reports, billing, team, profile, settings, help, authentication, public pages, legal previews, About and all 20 section guides. Locally bundled Noto Sans Bengali supports Bangla typography. Displayed counts, prices, Gregorian dates and Bangladesh times use locale-aware helpers.
- Stored names, notes, case identifiers, court names, uploaded filenames and existing record/audit text are preserved. Enums and ISO values remain canonical. Commercial plan names remain unchanged. Native date/file pickers and browser validation follow the browser/OS language rather than the application selector.
- Language switching keeps form drafts mounted. Validation messages update with the language. Failed translation downloads retain readable English and expose retry; regression tests exercise actual adapter failures, repeated retry, recovery in the same language and preservation of the input node/value.
- Catalog tests audit namespaces, static translation references, nonempty values, interpolation parity and guide coverage. All 140 Vitest tests across 15 files pass. ESLint, forced TypeScript checking and the production build pass. Vitest uses two concurrent workers to keep DOM-heavy suites within their normal timeout on local machines.
- All 18 Playwright journeys pass on desktop Chromium and Pixel 7 mobile Chromium. Bangla coverage includes demo entry, navigation, creating a case with Bengali names/notes, language changes during editing, persisted records/preferences after reload, browser-language defaults, pricing for both audiences, detailed guides, footers and registration. Existing English journeys continue to pass.
- Inspected desktop/mobile Bangla case-list and pricing screenshots. The mobile workspace header now gives controls their own row to prevent the translated brand from overlapping the selector/save status. Tests check non-overlap and viewport width. Case data retains its original language while UI labels are translated.
- Production entry JavaScript is 358.17 kB (115.51 kB gzip). Bangla catalogs remain separate lazy chunks, including the detailed guides catalog. No hosted CI or Firefox/WebKit run is implied by these local Chromium checks.
- Refreshed the clean source archive: 200 source/assets/configuration files, approximately 1.16 MiB. Extracted it into a fresh temporary folder, compared every entry against its source bytes, installed locked dependencies with `npm ci`, and successfully ran typecheck and a production build there. Removed the temporary extraction after verification.

## PostgreSQL schema and ER diagram — 5 November 2026

- Added six ordered migrations for PostgreSQL 17+: 35 application tables, 292 columns and 67 declared foreign keys. Tenant-owned relationships use composite workspace keys; all application tables enable and force RLS. Separate owner, application and service groups, column grants, checked functions and private/shared classification protect case content and file downloads.
- Added serialized quota checks, deferred last-owner protection, optimistic versions, immutable file/plan/history records, legal-hold guards, atomic audit/status/outbox events, verified invitation acceptance and ownership transfer. Independent review identified an invitation authorization race and disabled-inviter gap; both were fixed and covered by regression tests.
- Added a checksummed, advisory-lock migration runner with per-file transactions, drift checks, read-only status and safe retry after failed migrations. The test harness creates an isolated native PostgreSQL cluster or a randomly named test database on a supplied development server, then cleans up its own resources.
- Native PostgreSQL 18.6 successfully applied all six migrations and passed all 42 database/tooling tests. Coverage includes tenant isolation, assigned/shared permissions, private contacts, clean/download-authorized files, role escalation, quota races, stale writes, ownership, payment deduplication, hold enforcement, invitation revocation/expiry/authority races, Bangla strings and migration rollback/checksum/locking behavior. Windows sandbox restrictions required approved native execution for PostgreSQL WAL creation.
- Added an offline interactive HTML ER diagram, full Mermaid source and complete Markdown data dictionary. Independently compared all table names, column names/types and foreign-key mappings against the migrations. Browser checks covered selection, search/reset, relationship highlighting and SHA-256 fields with no browser errors; the full diagram was visually inspected.
- All 140 application tests, lint, TypeScript check and production build passed. Database tooling remains outside the frontend bundle. CI now includes PostgreSQL 17/18 jobs; no hosted CI execution is claimed by this local verification.
- Included the database directory and SQL/Mermaid files in the clean-source packager. The frontend still uses its existing demo storage. Authentication/API integration, object storage/scanning, delivery/payment workers, physical purge and deployed backup/PITR configuration remain separate work, documented in the database guide.

## MCP, security review and backend handoff | 9 November 2026

- Playwright MCP 1.64.1 initialized over stdio and listed 25 tools. Its isolated Chromium session found the workspace chooser at `/signin`, an HTTP 200 response, zero browser console errors and no failed requests. The project registers both MCP servers for VS Code. The Codex CLI also read both project-scoped server configurations as enabled.
- A live anonymous Context7 4.5.0 session listed `resolve-library-id` and `query-docs`, resolved `/vitejs/vite` and retrieved public guidance for `vite preview`.
- Installed a project-specific defensive adaptation of BehiSecc's VibeSec review skill at upstream revision `0590993b35ad51961f65a4d01cf1196dfead05bb`. The four offline security checks passed. Document previews check the declared MIME, Blob MIME and supported binary signatures. The local production preview and Vercel configuration share the same response headers.
- The initial production npm audit reported zero known advisories. The full audit found a moderate advisory in the development lint parser's transitive minimatch dependency. The parser now resolves version 11.0.1. Lint, path-matching checks and the full registry audit passed after the scoped update. [Dependency advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249)
- The component suite exposed a React cross-component update warning during initial English namespace loads. Deferring the English resource callback resolved it. The regression and Bangla recovery tests passed. All 152 application and packaging tests and all 20 desktop/mobile Chromium journeys passed.
- A disposable PostgreSQL 18.6 instance applied all six migrations and passed all 42 tests. The architecture report maps 25 named UI routes or patterns to the schema, covers 35 tables and lists all 67 foreign keys. It describes the intended Vercel/Supabase integration. The browser demo continues to save sample data in IndexedDB.
- Generated and visually reviewed all 21 PDF pages. The three reports each include dated new and previous update sections. A fresh offline report build matched the checked-in pages. The build, lint and TypeScript checks passed locally.

## Bilingual UI review, 10 November 2026

Playwright MCP exercised Common Person and Advocate sign-in in English and Bangla at 1440 × 900 and 390 × 844. All eight journeys passed in isolated Chromium sessions with fictional records. Each journey created, edited, searched and reopened a case, completed a linked reminder, previewed an uploaded text file after refreshing, opened billing details and switched workspaces. The personal journeys opened shared cases and the family invitation form. The advocate journeys completed a task and filtered practice reports.

The review corrected the following issues.

- A new personal case starts with the responsible advocate unassigned. Chamber cases still default to the advocate’s profile.
- A case without a hearing date displays its unscheduled status. The clock appears when both a date and a time are available, including on older saved cases.
- A UTF-8 text upload displays Bangla characters and punctuation correctly after refresh. The download retains the original bytes.
- Selecting another month in the phone agenda updates the calendar heading and the starting point for the navigation arrows. Calendar event counts also use the appropriate singular or plural in English.
- A report filtered only by an end date excludes cases without a hearing date. Resetting the filter returns them to the total.
- Dashboard greetings follow Bangladesh time in both languages, including the evening and midnight boundaries.

The browser sessions recorded zero console warnings or errors and zero failed HTTP requests. A separate layout check measured 140 combinations of page, language, role and viewport width, with no horizontal page overflow or overlapping mobile header controls. Lint, typecheck, the production build, 163 application and tooling tests, all 20 production-browser tests and four offline security checks passed.

## Advocate-only product and staff plans, 1 December 2026

The active UI now contains only the Advocate / Law Chamber experience in English and Bangla. Removed personal demo entry, audience selectors, navigation branches, plan catalog and three personal/shared guide variants. Seventeen section guides remain. Legacy `/shared` redirects to `/cases`; old audience query strings cannot restore retired account creation. Family remains a legal case type. Case-specific collaboration and protected owner roles remain available.

The user approved suggested monthly BDT demo plans for individual advocates and chambers: Starter 499 / 1 staff member, Plus 999 / 3, Pro 1,499 / 5, Max 2,499 / 10. Free and existing case allowances remain. Staff totals include the owner and pending invitation drafts. Cards, billing, landing previews and Bangla copy agree. Client case alerts are explicitly planned/demo features, and clients receiving messages do not need staff logins. No authentication, client delivery or checkout backend has been connected.

### Completed verification

- `npm test`: 179 tests passed across 21 files, including legacy snapshot preservation, stale-account rejection, Pro seat enforcement and English/Bangla plan selection/persistence.
- `npm run lint`, `npm run typecheck`, the production build and four `security:check` tests passed.
- `npm run test:e2e`: 22 desktop/mobile Chromium journeys passed, including Advocate-only entry, retired links, case editing, filters, uploaded file persistence, reset, lazy routes and bilingual pricing.
- Playwright MCP inspected desktop sign-in/billing and mobile Bangla pricing/sign-in with sample records. Applying Pro in Bangla persisted after refresh. Final inspected routes had no console warnings/errors or failed requests. The configured MCP smoke check also passed against a production preview.
- Desktop billing content, including footnotes, fits at 1440 × 900 and 1920 × 945; the final Bangla layout at 1366 × 680 ends at approximately y=679. The full footer remains below the content. Mobile retains natural scrolling and stacked cards.
- Vite 6.4.5 initially crashed with an `EBUSY` Windows file-watch error while Playwright rewrote a generated report asset. The watcher now ignores generated reports, test results, temporary output and deliverables. Production journeys and the running dev server remained healthy after the change. Context7 documentation was checked against the installed Vite types.
- A cold lazy-route import exposed a component-test timing failure under concurrent heavy browser execution. The redirect unit test preloads its real route components; the E2E suite continues to verify actual lazy loading. The full suite then passed.
- A final four-worker pricing run stalled during browser startup and screenshots. The same four checks passed with one worker. Playwright now uses two workers locally and in CI; the complete final 22-test suite passed with that configuration.
- The ERD source validator checked eight migrations, 35 tables, 292 columns, 67 foreign keys and 25 route patterns. All three reference PDFs were regenerated with dated new/previous updates, all 21 pages visually inspected, and their drawing/link signatures matched a fresh source build.

### Data preservation and database execution limitation

IndexedDB schema version 2 prevents older version-1 clients from reopening the upgraded database. In one transaction, a valid legacy snapshot is retained under `snapshot-v1-archive` and its existing Advocate records become the active version-2 snapshot. Retired records and uploaded Blobs are not merged or deleted. Archive conflicts and failed transactions preserve the original copies; ordinary saves/resets retain the recovery archive. Explicit adapter `clear()` still removes all local data.

Migration 0007 retires personal provisioning/plans and runtime access while retaining historical tenants and purchases for database administrator recovery. Migration 0008 appends Pro/Max version-2 terms without rewriting existing plan versions, subscriptions or entitlements. New regression tests cover upgrade preservation, runtime denial, cross-chamber grants and explicit plan-version transitions. Independent review found no remaining concrete migration defect; JS syntax checks, migration discovery and two standalone migration-runner tests passed.

`npm run test:db` could not execute the SQL suite: Windows Application Control blocked the embedded PostgreSQL `plpgsql.dll` during initialization, including outside the sandbox. No policy bypass was attempted. **Migrations 0007-0008 require full PostgreSQL integration testing on an approved host before deployment.** The earlier 42-test result applies only to migrations 0001-0006.

External client message recipients are a future schema addition: the current notification delivery FK targets workspace members. The backend must add verified client contacts, consent, case-recipient authorization and delivery tracking before sending messages without staff accounts. Existing client-role memberships remain subject to the existing SQL membership capacity guard.
