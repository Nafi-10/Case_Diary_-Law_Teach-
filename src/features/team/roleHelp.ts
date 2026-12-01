import type { Member } from "../../types";

export const roleHelp: Record<Member["role"], string> = {
  Owner: "Manages workspace, billing, members, and all workspace cases.",
  Admin: "Manages members and workspace cases. Cannot transfer ownership.",
  Advocate: "Works on assigned cases, hearing updates, and related documents.",
  Assistant:
    "Updates assigned tasks and documents. Cannot manage billing or access.",
  Viewer: "Reads explicitly shared cases and their permitted documents.",
};
