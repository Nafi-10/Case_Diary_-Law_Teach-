import { createContext } from "react";
import type { WorkspaceStore } from "./types";
export const StoreContext = createContext<WorkspaceStore | null>(null);
