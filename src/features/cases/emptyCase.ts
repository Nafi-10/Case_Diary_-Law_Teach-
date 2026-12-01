import { todayISO, uid } from "../../data/demo";
import type { CaseRecord } from "../../types";

export const emptyCase = (): CaseRecord => ({
  id: uid(),
  number: "",
  party: "",
  opposite: "",
  court: "",
  type: "Civil",
  status: "Active",
  hearing: "",
  time: "10:00",
  proceeding: "",
  advocate: "",
  filed: todayISO(),
  notes: "",
  updated: todayISO(),
  history: [],
});
