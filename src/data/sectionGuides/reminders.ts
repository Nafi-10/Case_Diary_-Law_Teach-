import type { SectionGuideContent } from "./types";

export const remindersGuide: SectionGuideContent = {
  title: "Reminders",
  overview:
    "Give important follow-ups a date and keep track of what you have finished.",
  purpose:
    "Reminders keep small but important actions visible alongside your case work. Use them for preparation, follow-ups or other dated prompts that you want to revisit, with a case link where the reminder relates to a particular matter.",
  steps: [
    [
      "Create a clear prompt",
      "Choose Set reminder and describe the action in its title. Set its date and time, then select a related case if needed.",
    ],
    [
      "Review what is coming",
      "Use the Upcoming, Completed and All tabs to change your view. Read the date and status label to distinguish a past-due action from one scheduled ahead.",
    ],
    [
      "Keep the list current",
      "Mark a reminder complete after the action is finished. Review completed reminders when you need to check what has already been handled.",
    ],
  ],
  benefits: [
    [
      "Less to remember",
      "Give each follow-up a visible place in your routine.",
    ],
    ["Useful context", "Connect reminders with the cases they concern."],
    [
      "Visible progress",
      "Separate finished actions from those still requiring attention.",
    ],
  ],
  note: "These are in-app reminders that save on this device when browser storage is available. No external notification is delivered.",
};
