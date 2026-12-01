import type { SectionGuideContent } from "./types";

export const calendarGuide: SectionGuideContent = {
  title: "Calendar",
  overview:
    "See hearings, reminders and deadlines in the context of your day, week or month.",
  purpose:
    "The calendar turns the dates in your case records and reminders into a visual schedule. Use it to prepare for upcoming hearings, see how busy a period looks and open the relevant case when you need more detail about an appointment.",
  steps: [
    [
      "Choose your view",
      "Switch between Month, Week and Day. Use the previous and next arrows to move through time, or Today to return to the current date.",
    ],
    [
      "Explore a date",
      "Select a date to see its schedule, then open a hearing to review the case. Use the Schedule and Deadlines tabs and their page controls to browse all entries.",
    ],
    [
      "Add a reminder",
      "Choose Create reminder, enter the action, date and time, and link a case if helpful. On a phone, use the agenda-style list to read the same schedule comfortably.",
    ],
  ],
  benefits: [
    [
      "A clearer schedule",
      "Understand how hearings and personal reminders fit together.",
    ],
    [
      "Earlier preparation",
      "Review upcoming dates before the day becomes busy.",
    ],
    [
      "Easy context switching",
      "Move directly from a hearing to its case record.",
    ],
  ],
  note: "Dates and times use Bangladesh time. Reminders are displayed in the app; this demo does not send email, SMS or push alerts.",
};
