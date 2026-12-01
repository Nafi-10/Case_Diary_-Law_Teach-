import type { SectionGuideContent } from "./types";

export const newCaseGuide: SectionGuideContent = {
  title: "Add a new case",
  overview:
    "Create an organized case record by starting with the essential details.",
  purpose:
    "This form creates the central record for a new matter. A clear case number, named parties and the correct court make the record easier to find later and provide context for the hearings, documents and tasks you add as work progresses.",
  steps: [
    [
      "Identify the matter",
      "Enter the case number, court and parties. Choose the case type and status, and check the required fields before continuing.",
    ],
    [
      "Add the useful context",
      "Record the relevant dates, next hearing details and notes where available. Check names and dates against your source information.",
    ],
    [
      "Review and save",
      "Save the form to create the demo record. If a field is missing, a number is duplicated or a plan limit is reached, follow the on-screen message before trying again.",
    ],
  ],
  benefits: [
    [
      "Consistent records",
      "Capture essential information in a familiar structure.",
    ],
    ["Easier follow-up", "Connect later updates to one identifiable matter."],
    [
      "Fewer avoidable mistakes",
      "Review required details and duplicate-number messages before saving.",
    ],
  ],
  note: "Saving adds a record to this on-device demo workspace. Check the storage status before leaving. It does not file a case with a court.",
};
