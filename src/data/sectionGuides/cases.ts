import type { SectionGuideContent } from "./types";

export const casesGuide: SectionGuideContent = {
  title: "My Cases",
  overview:
    "Find a matter quickly and keep its parties, court, status and next hearing together.",
  purpose:
    "My Cases is your workspace’s case register. Each record connects the identifying details of a matter with its hearing history, documents and related actions, so you can return to the same place whenever that case needs attention.",
  steps: [
    [
      "Find the right matter",
      "Search by case number, party or court. Combine a status tab with the court and hearing-date filters to narrow the list, then use the sort control to change its order.",
    ],
    [
      "Open or add a case",
      "Select a case row to review the full workspace for that matter. Choose Add new case to enter a new record and complete its required fields.",
    ],
    [
      "Review and export",
      "Use the page controls to browse remaining results. Export the filtered case list when you need a CSV copy of the visible selection.",
    ],
  ],
  benefits: [
    [
      "One reliable starting point",
      "Keep the essential details of each matter in a structured record.",
    ],
    [
      "Quicker preparation",
      "Spot the next hearing and current status while scanning your cases.",
    ],
    [
      "Useful organization",
      "Combine filters to focus on a court, date or stage of work.",
    ],
  ],
  note: "Use sample information in this demo. Records save on this device when browser storage is available; check the storage status before leaving. Browser data can be cleared.",
};
