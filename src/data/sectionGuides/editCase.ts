import type { SectionGuideContent } from "./types";

export const editCaseGuide: SectionGuideContent = {
  title: "Edit a case",
  overview: "Keep a case’s core information accurate as its details change.",
  purpose:
    "Edit case lets you correct or update the identifying details of an existing matter. Use it for the case’s current information; use the hearing-history function inside the case workspace when you need to record a proceeding as a dated event.",
  steps: [
    [
      "Confirm the record",
      "Check the case number and parties before changing anything. Review the pre-filled court, type, status and date fields.",
    ],
    [
      "Update the details",
      "Change the relevant fields and notes. Keep the case number distinct from other records and review any validation messages.",
    ],
    [
      "Save and check",
      "Save your changes, then review the case workspace to confirm the updated information is shown correctly.",
    ],
  ],
  benefits: [
    [
      "Current information",
      "Keep the details used throughout the workspace up to date.",
    ],
    [
      "Less duplication",
      "Correct an existing record instead of creating the same matter again.",
    ],
    [
      "Clearer history",
      "Separate edits to core information from dated hearing updates.",
    ],
  ],
  note: "Edits save on this device when browser storage is available. Check the storage status before leaving. A local change is not a court-system update.",
};
