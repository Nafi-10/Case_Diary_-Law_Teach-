# Table theme and About Case Diary implementation plan

**Goal:** Extend the approved light color system to every table and equivalent record list, and add a document-based About page immediately after Settings.

**Architecture:** Shared record colors and surface styles in `src/records.css`; existing case status colors become the common palette. Apply semantic tones to dashboard cases, documents, team members, tasks and reminders, preserving their interactions. Add a focused `src/pages/About.tsx` and `src/about.css`, registered at `/about` inside the existing workspace shell for both audiences.

**Tech stack:** Existing React, TypeScript, React Router and Lucide. No new dependencies.

**Sources:** Current request; `Case_Diary_Complete_Product_and_About_Brief.docx`, particularly sections 3–5 and 10–13; existing approved case table style. The parent firm's founder/location were cross-checked at https://thelegaldoors.com/about/.

## Design decisions

- Preserve the forest green, champagne, warm white and light status washes. Color always accompanies an existing status, priority or document-source label.
- Use sage for active/completed records, champagne for pending/due-today or high priority, blue for scheduled/closed/local documents, stone for neutral records, and soft rose for past-due actions. Completed state takes precedence over urgency.
- Include dashboard table/mobile cards and the document grid/list; enhance row-based members/tasks/reminders so the record experience stays consistent. Keep reports/calendar compact layouts intact.
- About is an informative workspace page: product story, mission/vision, two audiences, six everyday tools, principles, parent brand and concise questions. Adapt copy to current demo capabilities; do not claim implemented authentication, privacy guarantees, delivery or payments.
- Add About directly after Settings and before Help, with matching active state and breadcrumb. Keep phone navigation usable and restore browser viewport after QA.

## Work

- [x] Add shared record palette, apply it to all tables and equivalent lists, and adapt the document list to labeled mobile cards.
- [x] Implement the About page, source-based copy, responsive styling, route and navigation.
- [x] Check desktop and 320/390/768px layouts; exercise document modes, task/reminder completion, member views and About navigation for both account types.
- [x] Run existing tests, lint and production build; complete a fresh read-only review; save screenshots and update verification notes.

## Review focus

Long document/member names must wrap; actions must remain reachable on mobile. Completed tasks/reminders must lose past-due tint. Phone document rows must retain all columns as labeled fields. About copy must not imply court endorsement or a client relationship. The extra sidebar entry must remain reachable in a short desktop window.

**Execution ruling:** This is the existing non-Git localhost workspace. Work proceeds in place, with browser verification for reversible presentation changes and existing domain tests for regressions; no artificial component tests that mirror static markup.

**Follow-up:** The user supplied Advocate Md. Masum Billah’s portrait during implementation. It is copied unchanged to `public/images/advocate-md-masum-billah.png` and featured in the parent-brand section with an arched gold frame, full name and founder caption. Desktop uses two columns; mobile stacks the portrait and text. Verified image loading and no horizontal overflow down to 320px.

**Review:** Fresh read-only review found no significant issues. Two minor consistency findings (dashboard task state label and the final record card border) were corrected. Automated tests cover action state precedence and date boundaries; 17 pass.
