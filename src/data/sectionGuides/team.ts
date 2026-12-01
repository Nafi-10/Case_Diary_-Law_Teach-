import type { SectionGuideContent } from "./types";

export const teamGuide: SectionGuideContent = {
  title: "Team & Collaboration",
  overview:
    "Understand who is involved, what each role means and which cases they can access.",
  purpose:
    "This section organizes the people associated with your advocate workspace. Review member roles, case-specific access and available plan seats before preparing an invitation or changing how someone is represented in the demo.",
  steps: [
    [
      "Review your members",
      "Read each member’s role, status and scope. Use the role-permissions explanation to understand the intended responsibilities before making a change.",
    ],
    [
      "Prepare an invitation",
      "Enter the person’s details, choose a role and set workspace or case-specific scope. Check the plan’s seat allowance and save the invitation draft.",
    ],
    [
      "Manage access carefully",
      "Review and confirm any member role changes. The workspace owner has a protected role. Choose case-specific access when preparing a new invitation if only selected matters are relevant; existing scopes are shown for reference.",
    ],
  ],
  benefits: [
    [
      "Clearer responsibilities",
      "Distinguish roles instead of treating every member the same.",
    ],
    [
      "More deliberate access",
      "Review which matters are associated with each person.",
    ],
    [
      "Better capacity planning",
      "Count the owner, juniors, staff and invitation drafts against the plan. Client message recipients are separate from chamber staff accounts.",
    ],
  ],
  note: "Invitation drafts save on this device when browser storage is available and are not sent. Role changes do not grant real access to another account.",
};
