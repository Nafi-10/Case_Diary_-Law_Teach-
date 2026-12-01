import { afterEach, describe, expect, it, vi } from "vitest";
import {
  IDBFactory,
  IDBObjectStore,
  IDBVersionChangeEvent,
} from "fake-indexeddb";
import { createDemo } from "../data/demo";
import { createIndexedDBStorage } from "./indexedDBStorage";
import { createMemoryStorage } from "./memoryStorage";
import type { PersistedWorkspaceState } from "./types";
import { validatePersistedState } from "./validatePersistedState";

function fixture(): PersistedWorkspaceState {
  const state: PersistedWorkspaceState = {
    version: 2,
    account: "advocate",
    workspaces: {
      advocate: createDemo("advocate"),
    },
  };
  state.workspaces.advocate.name = "Saved chamber";
  state.workspaces.advocate.profile.bonusEligible = false;
  state.workspaces.advocate.notificationPreferences.tasks = false;
  state.workspaces.advocate.documents.push({
    id: "uploaded-file",
    name: "notes.txt",
    caseId: "advocate-case-1",
    category: "Evidence",
    size: 11,
    date: "2026-10-29",
    uploader: "Test Advocate",
    mime: "text/plain",
    file: new Blob(["Court notes"], { type: "text/plain" }),
  });
  return state;
}

function openDatabase(factory: IDBFactory, name: string, version?: number) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request =
      version === undefined ? factory.open(name) : factory.open(name, version);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("workspace"))
        request.result.createObjectStore("workspace");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function rawWrite(factory: IDBFactory, name: string, value: unknown) {
  const database = await openDatabase(factory, name);
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction("workspace", "readwrite");
    transaction.objectStore("workspace").put(value, "snapshot");
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  }).finally(() => database.close());
}

async function rawRead(factory: IDBFactory, name: string) {
  const database = await openDatabase(factory, name);
  return new Promise<unknown>((resolve, reject) => {
    const transaction = database.transaction("workspace", "readonly");
    const request = transaction.objectStore("workspace").get("snapshot");
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  }).finally(() => database.close());
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("persisted workspace validation", () => {
  it("accepts the complete Advocate workspace including uploaded Blob bytes", () => {
    const state = fixture();
    expect(validatePersistedState(state)).toEqual(state);
  });

  it.each([
    ["root", null, /snapshot/i],
    ["unknown version", { ...fixture(), version: 3 }, /version/i],
    ["invalid account", { ...fixture(), account: "administrator" }, /account/i],
    ["missing workspace", { ...fixture(), workspaces: {} }, /workspaces/i],
  ])("rejects %s", (_label, value, message) => {
    expect(() => validatePersistedState(value)).toThrow(message);
  });

  const corruptions: [
    string,
    (state: PersistedWorkspaceState) => void,
    RegExp,
  ][] = [
    [
      "plan from another account",
      (s) => {
        s.workspaces.advocate.plan = "Family";
      },
      /advocate.plan/,
    ],
    [
      "non-array cases",
      (s) => {
        Object.assign(s.workspaces.advocate, { cases: {} });
      },
      /advocate.cases/,
    ],
    [
      "sparse cases",
      (s) => {
        s.workspaces.advocate.cases = new Array(1);
      },
      /cases\[0\]/,
    ],
    [
      "invalid case status",
      (s) => {
        Object.assign(s.workspaces.advocate.cases[0], { status: "Deleted" });
      },
      /cases\[0\].status/,
    ],
    [
      "invalid shared flag",
      (s) => {
        Object.assign(s.workspaces.advocate.cases[0], { shared: "yes" });
      },
      /cases\[0\].shared/,
    ],
    [
      "invalid hearing",
      (s) => {
        Object.assign(s.workspaces.advocate.cases[0].history[0], {
          author: null,
        });
      },
      /history\[0\].author/,
    ],
    [
      "invalid task boolean",
      (s) => {
        Object.assign(s.workspaces.advocate.tasks[0], { done: "false" });
      },
      /tasks\[0\].done/,
    ],
    [
      "invalid task priority",
      (s) => {
        Object.assign(s.workspaces.advocate.tasks[0], { priority: "Urgent" });
      },
      /tasks\[0\].priority/,
    ],
    [
      "invalid reminder date",
      (s) => {
        Object.assign(s.workspaces.advocate.reminders[0], { date: undefined });
      },
      /reminders\[0\].date/,
    ],
    [
      "invalid member role",
      (s) => {
        Object.assign(s.workspaces.advocate.members[0], { role: "Superuser" });
      },
      /members\[0\].role/,
    ],
    [
      "invalid member status",
      (s) => {
        Object.assign(s.workspaces.advocate.members[0], { status: "Removed" });
      },
      /members\[0\].status/,
    ],
    [
      "invalid profile status",
      (s) => {
        Object.assign(s.workspaces.advocate.profile, { verification: "Done" });
      },
      /profile.verification/,
    ],
    [
      "invalid bonus flag",
      (s) => {
        Object.assign(s.workspaces.advocate.profile, { bonusEligible: 1 });
      },
      /profile.bonusEligible/,
    ],
    [
      "invalid notification flag",
      (s) => {
        Object.assign(s.workspaces.advocate.notificationPreferences, {
          hearings: "on",
        });
      },
      /notificationPreferences.hearings/,
    ],
    [
      "invalid activity",
      (s) => {
        Object.assign(s.workspaces.advocate.activity[0], { text: false });
      },
      /activity\[0\].text/,
    ],
    [
      "invalid document size",
      (s) => {
        s.workspaces.advocate.documents[0].size = -1;
      },
      /documents\[0\].size/,
    ],
    [
      "non-finite document size",
      (s) => {
        s.workspaces.advocate.documents[0].size = Number.NaN;
      },
      /documents\[0\].size/,
    ],
    [
      "invalid document MIME",
      (s) => {
        Object.assign(s.workspaces.advocate.documents[0], { mime: 7 });
      },
      /documents\[0\].mime/,
    ],
    [
      "invalid sample flag",
      (s) => {
        Object.assign(s.workspaces.advocate.documents[0], { sample: "yes" });
      },
      /documents\[0\].sample/,
    ],
    [
      "upload without bytes",
      (s) => {
        s.workspaces.advocate.documents[0].sample = false;
      },
      /documents\[0\].file/,
    ],
    [
      "upload with string bytes",
      (s) => {
        Object.assign(s.workspaces.advocate.documents[3], {
          file: "blob:expired",
        });
      },
      /documents\[3\].file/,
    ],
    [
      "sample with uploaded bytes",
      (s) => {
        s.workspaces.advocate.documents[0].file = new Blob(["data"]);
      },
      /documents\[0\].file/,
    ],
    [
      "password field",
      (s) => {
        Object.assign(s.workspaces.advocate.profile, {
          password: "never persist",
        });
      },
      /password/,
    ],
    [
      "legacy object URL",
      (s) => {
        Object.assign(s.workspaces.advocate.documents[0], {
          url: "blob:expired",
        });
      },
      /url/,
    ],
  ];

  it.each(corruptions)(
    "rejects %s with its field path",
    (_label, corrupt, message) => {
      const state = fixture();
      corrupt(state);
      expect(() => validatePersistedState(state)).toThrow(message);
    },
  );
});

describe("memory storage", () => {
  it("starts empty and does not claim browser persistence", async () => {
    const adapter = createMemoryStorage();
    expect(adapter.persistent).toBe(false);
    await expect(adapter.load()).resolves.toBeNull();
  });

  it("isolates seed, save, and load objects from later external mutations", async () => {
    const seed = fixture();
    const adapter = createMemoryStorage(seed);
    seed.workspaces.advocate.name = "Unwanted mutation";
    const first = await adapter.load();
    expect(first?.workspaces.advocate.name).toBe("Saved chamber");
    first!.workspaces.advocate.name = "Another unwanted mutation";
    expect((await adapter.load())?.workspaces.advocate.name).toBe(
      "Saved chamber",
    );
    const updated = fixture();
    updated.workspaces.advocate.name = "Saved update";
    await adapter.save(updated);
    updated.workspaces.advocate.name = "Mutation after save";
    expect((await adapter.load())?.workspaces.advocate.name).toBe(
      "Saved update",
    );
    const savedFile = (await adapter.load())?.workspaces.advocate.documents[3]
      .file;
    expect(await savedFile?.text()).toBe("Court notes");
  });

  it("clears the snapshot", async () => {
    const adapter = createMemoryStorage(fixture());
    expect(await adapter.load()).not.toBeNull();
    await adapter.clear();
    await expect(adapter.load()).resolves.toBeNull();
  });

  it("rejects malformed saves without replacing the last valid state", async () => {
    const adapter = createMemoryStorage(fixture());
    const invalid = fixture();
    invalid.workspaces.advocate.plan = "Family";
    await expect(adapter.save(invalid)).rejects.toThrow(/plan/);
    expect((await adapter.load())?.workspaces.advocate.plan).toBe("Plus");
  });
});

describe("IndexedDB storage", () => {
  it("opens a fresh database and restores the workspace, every field, and file bytes after reopening", async () => {
    const indexedDB = new IDBFactory();
    const adapter = createIndexedDBStorage({ indexedDB });
    expect(adapter.persistent).toBe(true);
    await expect(adapter.load()).resolves.toBeNull();
    const state = fixture();
    await adapter.save(state);
    const reopened = createIndexedDBStorage({ indexedDB });
    const loaded = await reopened.load();
    expect(loaded).toEqual(state);
    expect(loaded?.account).toBe("advocate");
    expect(await loaded?.workspaces.advocate.documents[3].file?.text()).toBe(
      "Court notes",
    );
    expect(loaded?.workspaces.advocate.documents[3].file?.type).toBe(
      "text/plain",
    );
    loaded!.workspaces.advocate.name = "Changed outside the adapter";
    expect((await reopened.load())?.workspaces.advocate.name).toBe(
      "Saved chamber",
    );
  });

  it("captures the submitted snapshot before an asynchronous open finishes", async () => {
    const indexedDB = new IDBFactory();
    const adapter = createIndexedDBStorage({ indexedDB });
    const state = fixture();
    const saving = adapter.save(state);
    state.workspaces.advocate.name = "Mutation while saving";
    await saving;
    expect((await adapter.load())?.workspaces.advocate.name).toBe(
      "Saved chamber",
    );
  });

  it.each([
    "unknown version",
    "malformed nested field",
    "null snapshot",
    "undefined snapshot",
  ])("preserves %s data when loading rejects", async (kind) => {
    const indexedDB = new IDBFactory();
    const databaseName = `corrupt-${kind}`;
    const invalid = fixture();
    if (kind === "unknown version") Object.assign(invalid, { version: 9 });
    if (kind === "malformed nested field")
      Object.assign(invalid.workspaces.advocate.tasks[0], { done: "yes" });
    const stored =
      kind === "null snapshot"
        ? null
        : kind === "undefined snapshot"
          ? undefined
          : invalid;
    await rawWrite(indexedDB, databaseName, stored);
    const adapter = createIndexedDBStorage({ indexedDB, databaseName });
    await expect(adapter.load()).rejects.toThrow();
    expect(await rawRead(indexedDB, databaseName)).toEqual(stored);
  });

  it("rejects invalid saves before replacing persisted data", async () => {
    const indexedDB = new IDBFactory();
    const adapter = createIndexedDBStorage({ indexedDB });
    await adapter.save(fixture());
    const invalid = fixture();
    invalid.workspaces.advocate.plan = "Family";
    await expect(adapter.save(invalid)).rejects.toThrow(/plan/);
    expect((await adapter.load())?.workspaces.advocate.plan).toBe("Plus");
  });

  it("clears workspace records and file bytes in one transaction", async () => {
    const indexedDB = new IDBFactory();
    const adapter = createIndexedDBStorage({ indexedDB });
    await adapter.save(fixture());
    expect(await adapter.load()).not.toBeNull();
    await adapter.clear();
    await expect(
      createIndexedDBStorage({ indexedDB }).load(),
    ).resolves.toBeNull();
  });

  it("rejects an aborted transaction even after the write request succeeds, retaining the previous snapshot", async () => {
    const indexedDB = new IDBFactory();
    const adapter = createIndexedDBStorage({ indexedDB });
    await adapter.save(fixture());
    const originalPut = IDBObjectStore.prototype.put;
    const put = vi
      .spyOn(IDBObjectStore.prototype, "put")
      .mockImplementation(function (this: IDBObjectStore, ...args) {
        const request = originalPut.apply(this, args);
        request.addEventListener("success", () => request.transaction!.abort());
        return request;
      });
    const updated = fixture();
    updated.workspaces.advocate.name = "Must not persist";
    await expect(adapter.save(updated)).rejects.toThrow(/abort/i);
    put.mockRestore();
    expect((await adapter.load())?.workspaces.advocate.name).toBe(
      "Saved chamber",
    );
  });

  it("reports unavailable IndexedDB for each operation", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const adapter = createIndexedDBStorage();
    await expect(adapter.load()).rejects.toThrow(/IndexedDB.*unavailable/i);
    await expect(adapter.save(fixture())).rejects.toThrow(
      /IndexedDB.*unavailable/i,
    );
    await expect(adapter.clear()).rejects.toThrow(/IndexedDB.*unavailable/i);
  });

  it("reports synchronous browser open denial without swallowing the cause", async () => {
    const indexedDB = new IDBFactory();
    vi.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new DOMException("Storage access denied", "SecurityError");
    });
    const adapter = createIndexedDBStorage({ indexedDB });
    await expect(adapter.load()).rejects.toThrow(/Storage access denied/);
  });

  it("reports an incompatible database version and leaves that database intact", async () => {
    const indexedDB = new IDBFactory();
    const databaseName = "future-database";
    const future = await openDatabase(indexedDB, databaseName, 3);
    future.close();
    const adapter = createIndexedDBStorage({ indexedDB, databaseName });
    await expect(adapter.load()).rejects.toThrow(/open|version/i);
    const reopened = await openDatabase(indexedDB, databaseName, 3);
    expect(reopened.version).toBe(3);
    reopened.close();
  });

  it("reports a failed write request and retains the previous snapshot", async () => {
    const indexedDB = new IDBFactory();
    const adapter = createIndexedDBStorage({ indexedDB });
    await adapter.save(fixture());
    const originalAdd = IDBObjectStore.prototype.add;
    const put = vi
      .spyOn(IDBObjectStore.prototype, "put")
      .mockImplementation(function (this: IDBObjectStore, ...args) {
        return originalAdd.apply(this, args);
      });
    const updated = fixture();
    updated.workspaces.advocate.name = "Must not replace the record";
    await expect(adapter.save(updated)).rejects.toThrow(
      /write|constraint|transaction/i,
    );
    put.mockRestore();
    expect((await adapter.load())?.workspaces.advocate.name).toBe(
      "Saved chamber",
    );
  });

  it("reports a blocked open and closes its late connection", async () => {
    const indexedDB = new IDBFactory();
    const databaseName = "blocked-open";
    const originalOpen = indexedDB.open.bind(indexedDB);
    const open = vi.spyOn(indexedDB, "open").mockImplementation((...args) => {
      const request = originalOpen(...args);
      queueMicrotask(() =>
        request.dispatchEvent(new IDBVersionChangeEvent("blocked")),
      );
      return request;
    });
    const adapter = createIndexedDBStorage({ indexedDB, databaseName });
    await expect(adapter.load()).rejects.toThrow(/blocked/i);
    open.mockRestore();
    const upgraded = await openDatabase(indexedDB, databaseName, 3);
    expect(upgraded.version).toBe(3);
    upgraded.close();
  });

  it("releases connections so subsequent upgrades are not blocked", async () => {
    const indexedDB = new IDBFactory();
    const databaseName = "upgrade-after-read";
    const adapter = createIndexedDBStorage({ indexedDB, databaseName });
    await adapter.save(fixture());
    await adapter.load();
    const upgraded = await openDatabase(indexedDB, databaseName, 3);
    expect(upgraded.version).toBe(3);
    upgraded.close();
  });
});
