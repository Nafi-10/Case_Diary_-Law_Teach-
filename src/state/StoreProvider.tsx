import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { WorkspaceStorageAdapter } from "../storage/types";
import { createIndexedDBStorage } from "../storage/indexedDBStorage";
import { StoreContext } from "./StoreContext";
import { createWorkspaceStore } from "./workspaceStore";
import { WorkspaceBoundary } from "../components/WorkspaceBoundary";
import { StoreNotifications } from "../components/StoreNotifications";

export function StoreProvider({
  children,
  storage,
}: {
  children: ReactNode;
  storage?: WorkspaceStorageAdapter;
}) {
  const [store] = useState(() =>
    createWorkspaceStore({ storage: storage ?? createIndexedDBStorage() }),
  );
  useEffect(() => {
    void store.initialize();
  }, [store]);
  return (
    <StoreContext.Provider value={store}>
      <WorkspaceBoundary>{children}</WorkspaceBoundary>
      <StoreNotifications />
    </StoreContext.Provider>
  );
}
