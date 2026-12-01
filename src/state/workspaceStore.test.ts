import { describe, expect, it } from "vitest";
import { createDemo } from "../data/demo";
import { createMemoryStorage } from "../storage/memoryStorage";
import type {
  PersistedWorkspaceState,
  WorkspaceStorageAdapter,
} from "../storage/types";
import { createWorkspaceStore } from "./workspaceStore";
import { createStoreSelection, shallowEqual } from "./selection";

const seed = (): PersistedWorkspaceState => ({
  version: 2,
  account: "advocate",
  workspaces: {
    advocate: createDemo("advocate"),
  },
});

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

describe("workspace state and persistence", () => {
  it("hydrates the saved Advocate workspace before editing", async () => {
    const saved = seed();
    saved.workspaces.advocate.name = "Saved chamber";
    const store = createWorkspaceStore({ storage: createMemoryStorage(saved) });
    expect(store.getSnapshot().hydrated).toBe(false);
    expect(() => store.forAccount("advocate").update((d) => d)).toThrow(
      /loading/i,
    );
    await store.initialize();
    expect(store.getSnapshot().account).toBe("advocate");
    expect(store.getSnapshot().workspaces.advocate.name).toBe("Saved chamber");
  });

  it("initializes once even when two callers mount concurrently", async () => {
    const gate = deferred();
    let loads = 0;
    const memory = createMemoryStorage(seed());
    const store = createWorkspaceStore({
      storage: {
        ...memory,
        load: async () => {
          loads++;
          await gate.promise;
          return memory.load();
        },
      },
    });
    const first = store.initialize();
    const second = store.initialize();
    gate.release();
    await Promise.all([first, second]);
    expect(loads).toBe(1);
    expect(store.getSnapshot().hydrated).toBe(true);
  });

  it("persists chamber edits across a new store instance", async () => {
    const storage = createMemoryStorage();
    const store = createWorkspaceStore({ storage });
    await store.initialize();
    store.forAccount("advocate").update((d) => ({ ...d, name: "New chamber" }));
    await store.flush();
    const reopened = createWorkspaceStore({ storage });
    await reopened.initialize();
    expect(reopened.getSnapshot().account).toBe("advocate");
    expect(reopened.getSnapshot().workspaces.advocate.name).toBe("New chamber");
  });

  it("keeps captured actions stable when opening the Advocate demo again", async () => {
    const store = createWorkspaceStore({ storage: createMemoryStorage() });
    await store.initialize();
    const advocateActions = store.forAccount("advocate");
    store.actions.switchAccount("advocate");
    advocateActions.update((d) => ({ ...d, name: "Delayed chamber update" }));
    advocateActions.log("Chamber only activity");
    const current = store.getSnapshot();
    expect(current.account).toBe("advocate");
    expect(current.workspaces.advocate.name).toBe("Delayed chamber update");
    expect(current.workspaces.advocate.activity[0].text).toBe(
      "Chamber only activity",
    );
    expect(store.forAccount("advocate")).toBe(advocateActions);
    await store.flush();
  });

  it("applies consecutive functional updates to the latest state", async () => {
    const store = createWorkspaceStore({ storage: createMemoryStorage() });
    await store.initialize();
    const { update } = store.forAccount("advocate");
    update((d) => ({ ...d, name: "A" }));
    update((d) => ({ ...d, name: d.name + "B" }));
    update((d) => ({ ...d, name: d.name + "C" }));
    await store.flush();
    expect(store.getSnapshot().workspaces.advocate.name).toBe("ABC");
  });

  it("serializes slow saves and eventually persists the latest edit", async () => {
    const storage = createMemoryStorage(seed());
    const gate = deferred();
    let saving = 0;
    let maximumConcurrent = 0;
    const store = createWorkspaceStore({
      storage: {
        ...storage,
        save: async (value) => {
          saving++;
          maximumConcurrent = Math.max(maximumConcurrent, saving);
          await gate.promise;
          await storage.save(value);
          saving--;
        },
      },
    });
    await store.initialize();
    store.forAccount("advocate").update((d) => ({ ...d, name: "First" }));
    store.forAccount("advocate").update((d) => ({ ...d, name: "Latest" }));
    gate.release();
    await store.flush();
    expect(maximumConcurrent).toBe(1);
    expect((await storage.load())?.workspaces.advocate.name).toBe("Latest");
  });

  it("retains unsaved edits on quota failure and retries the latest snapshot", async () => {
    const storage = createMemoryStorage(seed());
    let fail = true;
    const store = createWorkspaceStore({
      storage: {
        ...storage,
        persistent: true,
        save: (value) =>
          fail
            ? Promise.reject(new Error("Storage quota exceeded"))
            : storage.save(value),
      },
    });
    await store.initialize();
    store
      .forAccount("advocate")
      .update((d) => ({ ...d, name: "Keep this edit" }));
    expect(await store.flush()).toBe(false);
    expect(store.getSnapshot().persistence.status).toBe("error");
    expect(store.getSnapshot().persistence.canRetry).toBe(true);
    expect(store.getSnapshot().workspaces.advocate.name).toBe("Keep this edit");
    fail = false;
    expect(await store.actions.retrySave()).toBe(true);
    expect((await storage.load())?.workspaces.advocate.name).toBe(
      "Keep this edit",
    );
    expect(store.getSnapshot().persistence.status).toBe("saved");
  });

  it("does not overwrite unreadable saved data while allowing in-tab edits", async () => {
    let writes = 0;
    const storage: WorkspaceStorageAdapter = {
      name: "Unreadable store",
      persistent: true,
      load: async () => {
        throw new Error("Unsupported data version");
      },
      save: async () => {
        writes++;
      },
      clear: async () => {},
    };
    const store = createWorkspaceStore({ storage });
    await store.initialize();
    store
      .forAccount("advocate")
      .update((d) => ({ ...d, name: "In-tab changes" }));
    expect(await store.actions.retrySave()).toBe(false);
    expect(writes).toBe(0);
    expect(store.getSnapshot().hydrated).toBe(true);
    expect(store.getSnapshot().workspaces.advocate.name).toBe("In-tab changes");
    expect(store.getSnapshot().persistence.canRetry).toBe(false);
    expect(await store.actions.reset()).toBe(true);
    expect(writes).toBe(1);
    expect(store.getSnapshot().workspaces.advocate.name).not.toBe(
      "In-tab changes",
    );
  });

  it("resets the workspace after an in-flight save without resurrecting edits", async () => {
    const storage = createMemoryStorage(seed());
    const gate = deferred();
    const store = createWorkspaceStore({
      storage: {
        ...storage,
        save: async (value) => {
          await gate.promise;
          await storage.save(value);
        },
      },
    });
    await store.initialize();
    store.forAccount("advocate").update((d) => ({ ...d, cases: [] }));
    const reset = store.actions.reset();
    gate.release();
    expect(await reset).toBe(true);
    expect(store.getSnapshot().account).toBe("advocate");
    expect(store.getSnapshot().resetEpoch).toBe(1);
    const reopened = createWorkspaceStore({ storage });
    await reopened.initialize();
    expect(
      reopened.getSnapshot().workspaces.advocate.cases.length,
    ).toBeGreaterThan(0);
  });

  it("keeps current edits and forms intact when reset cannot be saved", async () => {
    const saved = seed();
    saved.workspaces.advocate.name = "Must retain";
    const storage = createMemoryStorage(saved);
    const store = createWorkspaceStore({
      storage: {
        ...storage,
        save: async () => {
          throw new Error("Disk full");
        },
      },
    });
    await store.initialize();
    expect(await store.actions.reset()).toBe(false);
    expect(store.getSnapshot().workspaces.advocate.name).toBe("Must retain");
    expect(store.getSnapshot().resetEpoch).toBe(0);
    expect((await storage.load())?.workspaces.advocate.name).toBe(
      "Must retain",
    );
  });

  it("reports memory-only storage honestly", async () => {
    const store = createWorkspaceStore({ storage: createMemoryStorage() });
    await store.initialize();
    expect(store.getSnapshot().persistence.status).toBe("memory");
    expect(await store.actions.retrySave()).toBe(false);
  });
});

describe("focused store subscriptions", () => {
  it("does not notify a cases subscriber for tasks, toasts or persistence status", async () => {
    const store = createWorkspaceStore({ storage: createMemoryStorage() });
    await store.initialize();
    const cases = createStoreSelection(
      store,
      (s) => s.workspaces[s.account].cases,
    );
    const initial = cases.getSnapshot();
    let notifications = 0;
    const unsubscribe = cases.subscribe(() => {
      notifications++;
    });
    store.actions.notify("Toast only");
    store.forAccount("advocate").update((d) => ({
      ...d,
      tasks: d.tasks.map((t, i) => (i ? t : { ...t, done: !t.done })),
    }));
    await store.flush();
    expect(notifications).toBe(0);
    expect(cases.getSnapshot()).toBe(initial);
    store
      .forAccount("advocate")
      .update((d) => ({ ...d, cases: d.cases.slice(1) }));
    expect(notifications).toBe(1);
    unsubscribe();
    store.forAccount("advocate").update((d) => ({ ...d, cases: [] }));
    expect(notifications).toBe(1);
    await store.flush();
  });

  it("caches selected field objects and follows workspace changes", async () => {
    const store = createWorkspaceStore({ storage: createMemoryStorage() });
    await store.initialize();
    const fields = createStoreSelection(
      store,
      (s) => ({
        cases: s.workspaces[s.account].cases,
        name: s.workspaces[s.account].name,
      }),
      shallowEqual,
    );
    const before = fields.getSnapshot();
    store.actions.notify("Unrelated notification");
    expect(fields.getSnapshot()).toBe(before);
    store
      .forAccount("advocate")
      .update((d) => ({ ...d, name: "Renamed chamber" }));
    expect(fields.getSnapshot().cases).toBe(
      store.getSnapshot().workspaces.advocate.cases,
    );
    expect(fields.getSnapshot()).not.toBe(before);
    await store.flush();
  });
});
