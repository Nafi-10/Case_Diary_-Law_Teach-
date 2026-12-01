import type { PersistedWorkspaceState, WorkspaceStorageAdapter } from "./types";
import { validatePersistedState } from "./validatePersistedState";

export function createMemoryStorage(
  initial?: PersistedWorkspaceState,
): WorkspaceStorageAdapter {
  let snapshot =
    initial === undefined
      ? null
      : structuredClone(validatePersistedState(initial));

  return {
    name: "Memory",
    persistent: false,
    async load() {
      return structuredClone(snapshot);
    },
    async save(state) {
      snapshot = structuredClone(validatePersistedState(state));
    },
    async clear() {
      snapshot = null;
    },
  };
}
