import type { AccountType, WorkspaceData } from "../types";

export type PersistenceState = {
  status: "loading" | "saving" | "saved" | "memory" | "error";
  storageName: string;
  error?: string;
  canRetry?: boolean;
};

export type WorkspaceStoreState = {
  account: AccountType;
  workspaces: Record<AccountType, WorkspaceData>;
  hydrated: boolean;
  resetEpoch: number;
  persistence: PersistenceState;
  toast: string;
};

export type WorkspaceActions = {
  update: (fn: (data: WorkspaceData) => WorkspaceData) => void;
  log: (message: string) => void;
};

export type AppActions = {
  switchAccount: (account: AccountType) => void;
  notify: (message: string) => void;
  reset: () => Promise<boolean>;
  retrySave: () => Promise<boolean>;
};

export type WorkspaceStore = {
  getSnapshot: () => WorkspaceStoreState;
  subscribe: (listener: () => void) => () => void;
  initialize: () => Promise<void>;
  forAccount: (account: AccountType) => WorkspaceActions;
  actions: AppActions;
  flush: () => Promise<boolean>;
};
