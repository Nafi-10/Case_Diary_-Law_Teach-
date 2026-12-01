# Public pricing and case table refinement

**Goal:** Extend the approved forest-and-gold pricing cards to both public audiences, and give the cases table a refined light color system that communicates status and hearing timing.

**Approach:** Reuse `PlanCards` with a presentation option separate from compact billing density; retain all public feature details and prices. Scope table changes to the cases list and its mobile cards. Status tints: sage Active, champagne Pending, blue Closed, stone Archived. Hearing labels identify Today, dates within seven days, and past dates needing review; closed/archived records do not receive urgency labels. Keep text alongside color.

- [x] Extend shared pricing presentation and responsive public layout; verify both audience selectors and registration links.
- [x] Add tested hearing-date classification and accessible status-colored table/mobile cards.
- [x] Browser-check desktop and 320/390/768px widths, filters and empty states; run tests, lint and build; save screenshots.

No dependency changes or backend changes. Mobile uses single-column pricing cards with full-width touch targets, and case cards preserve the same status/urgency information.
