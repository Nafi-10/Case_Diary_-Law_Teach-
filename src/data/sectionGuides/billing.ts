import type { SectionGuideContent } from "./types";

export const billingGuide: SectionGuideContent = {
  title: "Subscription & Billing",
  overview:
    "Choose a plan for one advocate or a chamber with 3, 5 or 10 members, including the owner.",
  purpose:
    "Subscription & Billing brings your current plan, active-case allowance, member seats and document count into one view. Use it to understand your workspace’s capacity and compare the available plans before trying a different configuration in the demo.",
  steps: [
    [
      "Check current usage",
      "Read the active-case and member counts alongside their limits. Document counts describe this demo workspace; browser storage is not a permanent archive.",
    ],
    [
      "Compare and preview",
      "Compare monthly BDT prices and total staff seats, including the owner. Juniors and staff use separate logins with assigned access. Choose Apply to demo to preview a plan; pending invitations also use seats.",
    ],
    [
      "Review billing details",
      "Open Billing details for the payment and renewal status. Read Cancellation options to understand the preview’s limits and the emphasis on preserving existing records.",
    ],
  ],
  benefits: [
    [
      "Transparent capacity",
      "See what your plan allows and how much of it is in use.",
    ],
    [
      "A considered choice",
      "Compare the available plans before changing your demo setup.",
    ],
    [
      "Records stay visible",
      "A lower demo limit restricts new additions rather than deleting existing cases.",
    ],
  ],
  note: "Clients receiving their own case updates do not use staff seats. Client messages and payments are not connected. Plan choices save on this device when browser storage is available.",
};
