import type { SectionGuideContent } from "./types";

export const tasksGuide: SectionGuideContent = {
  title: "Tasks",
  overview:
    "Turn case work into clear actions with an assignee, priority and due date.",
  purpose:
    "Tasks helps an advocate workspace organize the work around its cases. Each action can carry an owner, deadline and priority, making it easier to distinguish work that is still outstanding from work that has already been completed.",
  steps: [
    [
      "Define the action",
      "Choose Create task and write a specific title. Select an assignee, related case, due date and priority to give the task useful context.",
    ],
    [
      "Review the workload",
      "Use To do, Completed or All tasks to focus the list. Read the priority badge and the Past due, Due today or Scheduled label together.",
    ],
    [
      "Record completion",
      "Mark the task complete when the work is done. Return to the completed view to review finished actions, or reopen a task if more work is needed.",
    ],
  ],
  benefits: [
    [
      "Clear responsibility",
      "Show who is associated with an action in the workspace.",
    ],
    [
      "Better prioritization",
      "Compare urgency and due dates before choosing the next task.",
    ],
    [
      "Visible progress",
      "Keep outstanding and completed work easy to distinguish.",
    ],
  ],
  note: "Assignments and completion changes are local demo state. They do not notify or synchronize with another person.",
};
