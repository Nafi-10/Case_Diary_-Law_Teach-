# Compact workspace implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Address the user's six UI requests: two demo sign-ins, compact registration, complete month calendar, compact reports and billing, and clearer user guidance.

**Architecture:** Keep React and the existing isolated demo workspaces. Use responsive layouts, compact summaries, pagination, and dialogs rather than shrinking the whole interface or clipping content. Desktop target is a 1366 × 680 browser viewport and larger; mobile and browser zoom retain natural scrolling.

**Tech stack:** Existing React, TypeScript, CSS, Vite, Vitest.

**Spec:** User's six numbered requests and three annotated screenshots in this chat.

## Constraints and review focus
- Both demos enter the correct existing sample workspace without credentials; real authentication remains unconfigured.
- Desktop month view shows every date, including six-week months. Busy days expose all events through the selected-day schedule.
- Reports preserve filtering and exports, with pagination for lists that can grow.
- Billing preserves exact prices, limits, plan changes, usage and records; payment information opens in a dialog.
- Small screens, tall text, keyboard access, empty states and overflowing lists remain usable.

## Tasks
- [x] Add explicit common-person and advocate demo sign-ins; place registration fields in two columns and simplify supporting copy.
- [x] Adapt the shell and calendar to viewport height; compact events, selected-day details and deadline pagination.
- [x] Reorganize reports into compact summaries and paginated action/hearing lists.
- [x] Build a compact billing overview and five-column plan comparison with shared features stated once.
- [x] Verify both demo flows, registration, six-row month layout, reports filters/pagination and billing actions in browser; check desktop and mobile geometry; run tests, lint and build.

## Verification log
Completed 29 October 2026. Desktop layouts verified at 1920 × 945, 1366 × 680 and 1150 × 680; mobile at 390 × 844 retains scrolling. Browser QA covers both demo sign-ins, registration to personal onboarding, 42-date calendar and month navigation, deadline tab, report filters and growing advocate/hearing pagination, billing details and plan changes. A five-advocate fixture with a long name exposed no clipping after the review fixes. Desktop viewport sizing applies at width >=1100 and height >=680; smaller windows use natural flow.

Independent review fixed the 1100–1200px pricing-column conflict and growing advocate report pagination. Existing 12 business-rule tests remain green. UI changes were verified in the browser rather than tests that duplicate CSS implementation.

Follow-up: The user supplied a pricing-card reference. Compact billing cards now use dark forest panels, a gold recommended badge/ribbon and glow, raised recommended card, and features/button/price ordering matching the reference. Public pricing remains unchanged. Rechecked both account plan sets, selection dialogs and desktop/mobile geometry. Screenshots are in `docs/screenshots/`.
