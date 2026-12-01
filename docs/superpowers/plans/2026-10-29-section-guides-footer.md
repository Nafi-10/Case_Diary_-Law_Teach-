# Contextual section guides and Case Diary footer

Requested outcome: a dedicated introduction to every workspace section explaining purpose, use and benefits in detail, plus a distinctive footer consistent with the established forest-green, sage and gold theme.

Design: a reusable, keyboard-accessible disclosure above each workspace page, with a concise overview always visible and three detailed reading panels on expansion. Guidance follows the active route and account, including case creation/editing and personal shared cases. Public pricing uses the same guide. A compact expandable workspace footer and a full public footer share useful navigation, parent-brand attribution and an honest demo note. No new services or external messaging.

Existing constraints: retain mobile readability, existing demo functionality and compact desktop calendar/reports/billing views when guides are closed. Expanded explanations use natural document flow. No Git repository is available; work directly in the existing project. Use visual/browser checks for presentation changes and existing automated checks for regressions.

- [x] Write accurate, account-aware guide content and route selection.
- [x] Implement the guide, footer and responsive layout; integrate across workspace and public pricing.
- [x] Check all guide routes, expansion and navigation; inspect desktop and mobile, including compact pages.
- [x] Run tests, lint and production build; obtain one fresh read-only review and record results.

Review focus: correct route precedence, truthful demo boundaries, account-specific wording, keyboard disclosure, usable footer links, mobile overflow, and compact-page clipping when opening and closing a guide/footer.

## Completion evidence

- Added `sectionGuides.ts`, `SectionGuide.tsx`, `ProjectFooter.tsx`, and `guidance.css`; integrated in Shell and PublicLayout, with an audience-aware pricing guide.
- Native details/summary disclosures support keyboard expansion. Route/account changes reset the guide. Desktop uses three reading columns; tablet uses two and mobile one. Open guides/footer release compact viewport constraints.
- Billing cancellation moved into the current-plan panel header with mobile wrapping and a 44px phone target. Reports show two action/hearing entries per page to keep text legible with the added guide/footer; remaining entries remain paginated.
- Browser checks covered every sidebar destination, new/detail/edit case guides, personal shared/team/profile variants, pricing audience switching, keyboard Enter/Control+End, footer-to-pricing/help navigation, and widths 320, 390, 768, 1100 and 1366.
- At 1366×680, calendar, reports and billing all have document height 680px. Content bottoms are 627px, 627px and 625.27px respectively, ahead of the footer at 635px. Narrower desktop billing is permitted to grow naturally rather than overlap the footer.
- 17 existing tests passed; lint and production build passed. Presentation verified directly rather than adding static markup tests.
- One independent read-only review found no structural blockers. Corrected its three copy findings: “Set reminder” label, cases-by-assigned-advocate metric wording, and distinction between member role changes and invitation access scope. These corrections matter to the requested instructional accuracy and were checked against page source.
- Saved desktop/mobile guide and footer screenshots under `docs/screenshots/`; restored the browser viewport and left the Calendar guide open for review.
