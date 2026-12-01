import type { SectionGuideContent } from "./types";

export const reportsGuide: SectionGuideContent = {
  title: "Reports",
  overview:
    "Understand your case mix, team workload and upcoming actions at a glance.",
  purpose:
    "Reports summarizes the records already in your workspace. It combines case counts by status and assigned advocate with overdue actions and upcoming hearings, helping you review the shape of the workload and decide which records need closer attention.",
  steps: [
    [
      "Set the scope",
      "Choose a case status and optional hearing-date range. The selected view updates from those filters; use Reset to return to the full view.",
    ],
    [
      "Read the overview",
      "Compare the status and team bars, then inspect the overdue actions and upcoming hearings. Use page controls to see additional entries without losing your place.",
    ],
    [
      "Keep a snapshot",
      "Choose Export report to download the selected report as JSON. Open the underlying case or task section when you need to act on an item.",
    ],
  ],
  benefits: [
    [
      "Workload visibility",
      "Compare how cases are distributed across statuses and team members.",
    ],
    [
      "Focused review",
      "Look at a relevant date range instead of every matter at once.",
    ],
    ["Actionable context", "Review upcoming hearings alongside overdue work."],
  ],
  note: "These figures describe the current demo records. They are not predictions of legal outcomes or independent performance assessments.",
};
