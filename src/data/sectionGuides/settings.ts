import type { SectionGuideContent } from "./types";

export const settingsGuide: SectionGuideContent = {
  title: "Settings",
  overview:
    "Make the workspace yours and understand exactly what each preference changes.",
  purpose:
    "Settings gathers account details, security information, notification preferences, workspace naming and data controls. Use the category menu to find the setting you need, then read its explanation before saving or resetting anything.",
  steps: [
    [
      "Personalize your details",
      "Open Account details to edit contact details, or Workspace to rename the workspace. Save in the relevant area; use Edit full profile for the complete profile form.",
    ],
    [
      "Review preferences",
      "Open Notifications to try the preference switches. Read Security to see which sign-in and account-protection services are not yet connected.",
    ],
    [
      "Manage demo data",
      "Open Data & privacy to check saving status, retry a failed save, export JSON metadata, or reset the Advocate demo workspace. The reset restores sample data and clears local changes and uploaded files.",
    ],
  ],
  benefits: [
    [
      "A familiar workspace",
      "Use names and contact details that make the demo easier to recognize.",
    ],
    [
      "Clear controls",
      "Find related preferences together with an explanation of their effect.",
    ],
    [
      "Intentional data handling",
      "Review export and reset choices before taking action.",
    ],
  ],
  note: "Preferences use on-device IndexedDB when available, with no server backup or sync. Exports contain record metadata, not uploaded file contents. Browser data can be cleared; security and notification delivery are not connected.",
};
