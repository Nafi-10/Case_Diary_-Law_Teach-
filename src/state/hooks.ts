import { useContext, useMemo, useSyncExternalStore } from "react";
import type { WorkspaceData } from "../types";
import { StoreContext } from "./StoreContext";
import { createStoreSelection, shallowEqual } from "./selection";
import type { WorkspaceStoreState } from "./types";

export function useStoreApi() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("Workspace provider is missing");
  return store;
}
export function useStoreSelector<T>(
  selector: (state: WorkspaceStoreState) => T,
  equal: (a: T, b: T) => boolean = Object.is,
) {
  const store = useStoreApi();
  const selection = useMemo(
    () => createStoreSelection(store, selector, equal),
    [store, selector, equal],
  );
  return useSyncExternalStore(
    selection.subscribe,
    selection.getSnapshot,
    selection.getSnapshot,
  );
}
const selectAccount = (state: WorkspaceStoreState) => state.account;
const selectPersistence = (state: WorkspaceStoreState) => state.persistence;
export const useAccount = () => useStoreSelector(selectAccount);
export const usePersistence = () => useStoreSelector(selectPersistence);
export const useAppActions = () => useStoreApi().actions;

export function useWorkspace<K extends keyof WorkspaceData>(
  ...keys: K[]
): Pick<WorkspaceData, K> {
  const fields = keys.join("|");
  const selector = useMemo(() => {
    const requested = fields.split("|").filter(Boolean) as K[];
    return (state: WorkspaceStoreState) =>
      Object.fromEntries(
        requested.map((key) => [key, state.workspaces[state.account][key]]),
      ) as Pick<WorkspaceData, K>;
  }, [fields]);
  return useStoreSelector(selector, shallowEqual);
}
export function useWorkspaceActions() {
  const store = useStoreApi();
  const account = useAccount();
  return store.forAccount(account);
}
