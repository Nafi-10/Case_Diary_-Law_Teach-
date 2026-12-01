import { createDemo, todayISO, uid } from "../data/demo";
import type { AccountType, WorkspaceData } from "../types";
import type {
  PersistedWorkspaceState,
  WorkspaceStorageAdapter,
} from "../storage/types";
import type {
  PersistenceState,
  WorkspaceActions,
  WorkspaceStore,
  WorkspaceStoreState,
} from "./types";

export function createWorkspaceStore({
  storage,
}: {
  storage: WorkspaceStorageAdapter;
}): WorkspaceStore {
  const freshWorkspaces = (): Record<AccountType, WorkspaceData> => ({
    advocate: createDemo("advocate"),
  });
  const settledStatus = (): PersistenceState => ({
    status: storage.persistent ? "saved" : "memory",
    storageName: storage.name,
  });
  let state: WorkspaceStoreState = {
    account: "advocate",
    workspaces: freshWorkspaces(),
    hydrated: false,
    resetEpoch: 0,
    toast: "",
    persistence: { status: "loading", storageName: storage.name },
  };
  const listeners = new Set<() => void>();
  let initialization: Promise<void> | undefined;
  let writing: Promise<boolean> | undefined;
  let resetting: Promise<boolean> | undefined;
  let revision = 0;
  let savedRevision = 0;
  let loadFailed = false;
  function publish(next: WorkspaceStoreState) {
    state = next;
    for (const listener of [...listeners]) listener();
  }
  function persistence(next: PersistenceState) {
    publish({ ...state, persistence: next });
  }
  function failed(error: unknown, operation: "load" | "save" | "reset") {
    const detail =
      error instanceof Error
        ? error.message
        : "Browser storage is unavailable.";
    const message =
      operation === "load"
        ? "Saved data could not be opened. Changes stay in this tab. Reset local demo data in Settings to enable saving."
        : operation === "reset"
          ? "The reset could not be saved. Your current edits are still available."
          : "Changes could not be saved on this device. Keep this tab open and retry in Settings.";
    publish({
      ...state,
      toast: message,
      persistence: {
        status: "error",
        storageName: storage.name,
        error: `${message} ${detail}`,
        canRetry: !loadFailed,
      },
    });
  }
  function snapshot(): PersistedWorkspaceState {
    return { version: 2, account: state.account, workspaces: state.workspaces };
  }
  async function writePending(): Promise<boolean> {
    while (savedRevision < revision) {
      const targetRevision = revision;
      const targetSnapshot = snapshot();
      try {
        await storage.save(targetSnapshot);
        savedRevision = targetRevision;
      } catch (error) {
        failed(error, "save");
        return false;
      }
    }
    persistence(settledStatus());
    return true;
  }
  // Serialize writes and coalesce changes made while an earlier save is pending.
  function flush(): Promise<boolean> {
    if (!state.hydrated || loadFailed) return Promise.resolve(false);
    if (!writing) {
      if (savedRevision === revision) return Promise.resolve(true);
      writing = writePending().finally(() => {
        writing = undefined;
      });
    }
    return writing.then((ok) =>
      ok && savedRevision < revision ? flush() : ok,
    );
  }
  function changed() {
    revision++;
    if (!loadFailed) {
      persistence({ status: "saving", storageName: storage.name });
      void flush();
    }
  }
  function assertWritable() {
    if (!state.hydrated) throw new Error("Workspace is still loading.");
    if (resetting) throw new Error("Workspace reset is in progress.");
  }
  function initialize(): Promise<void> {
    if (!initialization)
      initialization = (async () => {
        try {
          const saved = await storage.load();
          if (saved)
            publish({
              ...state,
              account: saved.account,
              workspaces: saved.workspaces,
              hydrated: true,
              persistence: settledStatus(),
            });
          else {
            publish({ ...state, hydrated: true });
            changed();
            await flush();
          }
        } catch (error) {
          // Do not overwrite an unreadable saved snapshot with fallback demo seeds.
          loadFailed = true;
          publish({ ...state, hydrated: true });
          failed(error, "load");
        }
      })();
    return initialization;
  }
  const boundActions = new Map<AccountType, WorkspaceActions>();
  function forAccount(account: AccountType): WorkspaceActions {
    if (account !== "advocate") throw new Error("Unsupported account type.");
    let actions = boundActions.get(account);
    if (!actions) {
      const update = (fn: (data: WorkspaceData) => WorkspaceData) => {
        assertWritable();
        const previous = state.workspaces[account];
        const next = fn(previous);
        if (Object.is(previous, next)) return;
        publish({
          ...state,
          workspaces: { ...state.workspaces, [account]: next },
        });
        changed();
      };
      actions = {
        update,
        log: (message) =>
          update((d) => ({
            ...d,
            activity: [
              { id: uid(), text: message, date: todayISO() },
              ...d.activity,
            ].slice(0, 20),
          })),
      };
      boundActions.set(account, actions);
    }
    return actions;
  }
  function reset(): Promise<boolean> {
    if (resetting) return resetting;
    resetting = (async () => {
      await initialize();
      if (writing) await writing;
      const replacement: PersistedWorkspaceState = {
        version: 2,
        account: state.account,
        workspaces: freshWorkspaces(),
      };
      try {
        // Replace the active workspace; the legacy recovery archive remains intact.
        await storage.save(replacement);
        loadFailed = false;
        revision++;
        savedRevision = revision;
        publish({
          ...state,
          workspaces: replacement.workspaces,
          resetEpoch: state.resetEpoch + 1,
          toast: "",
          persistence: settledStatus(),
        });
        return true;
      } catch (error) {
        failed(error, "reset");
        return false;
      }
    })().finally(() => {
      resetting = undefined;
    });
    return resetting;
  }
  return {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    initialize,
    forAccount,
    flush,
    actions: {
      switchAccount: (account) => {
        if (account !== "advocate")
          throw new Error("Unsupported account type.");
        assertWritable();
        if (state.account !== account) {
          publish({ ...state, account });
          changed();
        }
        publish({
          ...state,
          toast: "Chamber demo workspace opened.",
        });
      },
      notify: (message) => publish({ ...state, toast: message }),
      reset,
      retrySave: async () => {
        await initialize();
        if (resetting) return resetting;
        if (loadFailed || !storage.persistent) return false;
        changed();
        return flush();
      },
    },
  };
}
