---
name: vibesec
description: Apply VibeSec secure-coding guidance to Case Diary changes involving React, local documents, browser storage, exports, authentication, or the PostgreSQL trust boundary. Use for a defensive review before changing or releasing these features.
license: Apache-2.0
---

# VibeSec secure coding for Case Diary

This repository skill adapts the free VibeSec Skill by BehiSecc. The upstream work covers secure development and review. This modified edition selects preventive guidance and adds Case Diary paths, review steps and local test commands. Its reference revision is `0590993b35ad51961f65a4d01cf1196dfead05bb`. [Upstream skill and revision](https://github.com/BehiSecc/VibeSec-Skill/blob/0590993b35ad51961f65a4d01cf1196dfead05bb/SKILL.md) · [Apache 2.0 license](./LICENSE)

In a repository-aware Copilot session, ask **“Use the vibesec skill to review my change to the document library. Identify the data boundary and run the relevant local tests.”** Other editors can open this file directly. The deterministic checks run from a terminal with the project's installed dependencies.

## Trace the changed data

1. Identify any case information, credentials, file bytes or actor IDs the change handles. Follow them from a form or route through the store to persistence, preview, download or export. Use invented records and files for tests. Keep case contents and credentials out of prompts, diagnostics, telemetry and version control.
2. In the current demo, the browser stores records and uploaded files in IndexedDB on the same device. Inspect `src/state/`, `src/storage/` and the relevant feature. Treat restored data as input. A local account switch or a client-selected workspace grants no server authority.
3. Render case text through normal React text interpolation. In a file review, inspect both `Documents.tsx` and `CaseForm.tsx`. Both import the shared upload validator. Check declared types, sizes, actual bytes for supported binary previews, restricted iframe permissions, object URL cleanup and the download fallback for older records. Review spreadsheet exports at the CSV cell encoder before a file is generated. [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
4. For a future service, verify the external identity on the server. Pass the mapped actor and selected workspace to the database on one checked-out connection, in one transaction, using bound parameters. Test both permitted and denied operations for separate workspaces and case grants. Use the runtime role described in `database/README.md`. Keep SQL passwords and privileged Supabase keys server-side.
5. Trace future file downloads through the authorized clean version row before issuing a short-lived URL to an object in private storage. Record the server-side file validation, quarantine and scanning needed before accepting real uploads. Review any required CSP origin change separately for local development, preview and production.

## Collect evidence

Run the relevant commands in the repository root.

| Command                                                                    | What it checks                                                                                                                                                          |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run security:check`                                                   | Offline regression checks for frontend source, restricted document frames, browser credentials and configured response headers.                                         |
| `npm test -- src/features/documents/Documents.test.tsx src/domain.test.ts` | Actual input and preview behavior, including format mismatches, previously stored files, downloads and CSV encoding.                                                    |
| `npm run test:db`                                                          | Schema access, grants, row security and transactional invariants using the repository's PostgreSQL test harness. For a local-only run, leave `TEST_DATABASE_URL` unset. |
| `npm run test:e2e`                                                         | Desktop and mobile Chromium journeys against the local production preview with the project's response headers. Requires locally installed test browsers.                |

For each finding, give the path, affected behavior, evidence and residual risk. Name the tests run. Keep results for this local build distinct from a deployed service assessment. For example, a matching file header selects a previewer. Production malware analysis and access control require separate services and tests.
