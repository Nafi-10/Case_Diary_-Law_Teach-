import type { SectionGuideContent } from "./types";

export const caseDetailsGuide: SectionGuideContent = {
  title: "Case workspace",
  overview:
    "Bring the story of one case into focus, from its next hearing to its supporting records.",
  purpose:
    "The case workspace gathers the details and activity for one matter. Use its overview and tabs to move between the current position, hearing history, documents, tasks and access information without losing the context of the case you are working on.",
  steps: [
    [
      "Check the essentials",
      "Confirm the case number, parties, court, status and next hearing. Use Edit case when a core detail needs correcting.",
    ],
    [
      "Record progress",
      "Open the hearing-history area to add a dated update and the next hearing information. Existing history stays available so earlier proceedings remain easy to review.",
    ],
    [
      "Review connected work",
      "Use Documents, Tasks and Access to inspect related files, actions and members. Read the confirmation carefully before changing the case to closed or archived.",
    ],
  ],
  benefits: [
    [
      "Full context",
      "Read a matter’s current details alongside its past activity.",
    ],
    [
      "Better handovers",
      "Keep related records organized around the case they support.",
    ],
    [
      "Clear next steps",
      "Check what is due and who is involved before continuing work.",
    ],
  ],
  note: "Files, history and access changes are local demo records. This workspace is not connected to court records or live collaborators.",
};
