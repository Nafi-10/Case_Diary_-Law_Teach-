import type { SectionGuideContent } from "./types";

export const documentsGuide: SectionGuideContent = {
  title: "Documents",
  overview:
    "Find supporting files by case, category or date and keep their context close at hand.",
  purpose:
    "Documents is a searchable library of the files associated with your workspace. Use it to locate supporting material, review its case and category, and open a preview or download when the file is available on this device.",
  steps: [
    [
      "Locate a document",
      "Search by name and combine category, case, uploader and date filters. Switch between Grid and List depending on how you prefer to scan the results.",
    ],
    [
      "Add a sample file",
      "Choose Upload document, select a supported file up to 10 MB and enter its category and case association. Check the upload message before continuing.",
    ],
    [
      "Preview or download",
      "Open the preview control to inspect a supported file. Use Download when you need to open it elsewhere; sample placeholders are labeled separately from local uploads.",
    ],
  ],
  benefits: [
    [
      "Faster retrieval",
      "Use several filters together instead of searching every case individually.",
    ],
    [
      "Better organization",
      "Keep the file’s category and related matter visible.",
    ],
    [
      "Flexible browsing",
      "Choose cards or a table, with a readable layout on mobile.",
    ],
  ],
  note: "Uploads save in IndexedDB on this device when available, with no server backup or sync. Browser data can be cleared. If saving fails, files remain available only in this tab. Use sample documents only.",
};
