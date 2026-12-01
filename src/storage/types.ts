import type { AccountType, WorkspaceData } from "../types";

export type PersistedWorkspaceState = {
  version: 2;
  account: AccountType;
  workspaces: Record<AccountType, WorkspaceData>;
};

export interface WorkspaceStorageAdapter {
  readonly name: string;
  readonly persistent: boolean;
  load(): Promise<PersistedWorkspaceState | null>;
  save(state: PersistedWorkspaceState): Promise<void>;
  clear(): Promise<void>;
}
