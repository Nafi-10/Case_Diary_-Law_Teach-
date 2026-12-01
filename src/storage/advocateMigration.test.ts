import { afterEach, describe, expect, it, vi } from "vitest";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { createDemo } from "../data/demo";
import { createWorkspaceStore } from "../state/workspaceStore";
import type { AccountType } from "../types";
import { PLANS } from "../domain";
import { createIndexedDBStorage } from "./indexedDBStorage";
import { createMemoryStorage } from "./memoryStorage";

const databaseName = "advocate-migration-test";
const archiveKey = "snapshot-v1-archive";

function legacySnapshot() {
  const advocate = createDemo("advocate");
  advocate.name = "Saved chamber";
  const retired = createDemo("advocate");
  retired.name = "Retired workspace";
  retired.plan = "Family";
  retired.cases[0].party = "Legacy private party";
  retired.documents.push({
    id: "legacy-upload",
    name: "legacy.txt",
    caseId: retired.cases[0].id,
    category: "Evidence",
    size: 12,
    date: "2026-11-10",
    uploader: "Legacy user",
    mime: "text/plain",
    file: new Blob(["Legacy bytes"], { type: "text/plain" }),
  });
  return {
    version: 1,
    account: "personal",
    workspaces: { advocate, personal: retired },
  };
}

async function access(factory: IDBFactory, key: string, value?: unknown) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(databaseName);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("workspace");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(
        "workspace",
        value === undefined ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("workspace");
      const request =
        value === undefined ? store.get(key) : store.put(value, key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

afterEach(() => vi.restoreAllMocks());

describe("Advocate-only product boundary", () => {
  it("creates only the Advocate workspace and offers only its plans", async () => {
    const store = createWorkspaceStore({ storage: createMemoryStorage() });
    await store.initialize();
    expect(Object.keys(store.getSnapshot().workspaces)).toEqual(["advocate"]);
    expect(Object.keys(PLANS)).toEqual(["advocate"]);
  });

  it("rejects stale callers requesting retired accounts before changing state", async () => {
    const store = createWorkspaceStore({ storage: createMemoryStorage() });
    await store.initialize();
    const before = store.getSnapshot();
    const retired = "personal" as AccountType;
    expect(() => store.actions.switchAccount(retired)).toThrow(/unsupported/i);
    expect(() => store.forAccount(retired)).toThrow(/unsupported/i);
    expect(() => createDemo(retired)).toThrow(/unsupported/i);
    expect(store.getSnapshot()).toBe(before);
  });
});

describe("legacy browser snapshot migration", () => {
  it("blocks older application tabs from reopening the database to overwrite migrated data", async () => {
    const indexedDB = new IDBFactory();
    await access(indexedDB, "snapshot", legacySnapshot());
    const adapter = createIndexedDBStorage({ indexedDB, databaseName });
    const migrated = await adapter.load();
    const staleOpen = new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1);
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
    await expect(staleOpen).rejects.toMatchObject({ name: "VersionError" });
    expect(await adapter.load()).toEqual(migrated);
  });

  it("preserves both recovery copies when a legacy snapshot reappears", async () => {
    const indexedDB = new IDBFactory();
    const previous = legacySnapshot();
    await access(indexedDB, "snapshot", previous);
    const adapter = createIndexedDBStorage({ indexedDB, databaseName });
    await adapter.load();
    const stale = legacySnapshot();
    stale.workspaces.personal.name = "Changes in a stale copy";
    await access(indexedDB, "snapshot", stale);
    await expect(adapter.load()).rejects.toThrow(/older app tab/i);
    expect(await access(indexedDB, archiveKey)).toEqual(previous);
    expect(await access(indexedDB, "snapshot")).toEqual(stale);
  });

  it("opens the original Advocate records and archives retired data without merging it", async () => {
    const indexedDB = new IDBFactory();
    const previous = legacySnapshot();
    await access(indexedDB, "snapshot", previous);
    const adapter = createIndexedDBStorage({ indexedDB, databaseName });
    const store = createWorkspaceStore({ storage: adapter });
    await store.initialize();
    expect(store.getSnapshot().account).toBe("advocate");
    expect(Object.keys(store.getSnapshot().workspaces)).toEqual(["advocate"]);
    expect(store.getSnapshot().workspaces.advocate).toEqual(
      previous.workspaces.advocate,
    );
    const active = await adapter.load();
    expect(active?.version).toBe(2);
    expect(await access(indexedDB, archiveKey)).toEqual(previous);
    const archived = (await access(indexedDB, archiveKey)) as ReturnType<
      typeof legacySnapshot
    >;
    expect(
      await archived.workspaces.personal.documents.at(-1)?.file?.text(),
    ).toBe("Legacy bytes");
    store
      .forAccount("advocate")
      .update((data) => ({ ...data, name: "Updated chamber" }));
    await store.flush();
    await store.actions.reset();
    expect(await access(indexedDB, archiveKey)).toEqual(previous);
  });

  it("handles two tabs migrating together without replacing the recovery archive", async () => {
    const indexedDB = new IDBFactory();
    const previous = legacySnapshot();
    await access(indexedDB, "snapshot", previous);
    const first = createIndexedDBStorage({ indexedDB, databaseName });
    const second = createIndexedDBStorage({ indexedDB, databaseName });
    const [a, b] = await Promise.all([first.load(), second.load()]);
    expect(a?.version).toBe(2);
    expect(b).toEqual(a);
    expect(await access(indexedDB, archiveKey)).toEqual(previous);
  });

  it("preserves the live legacy snapshot if archiving cannot commit", async () => {
    const indexedDB = new IDBFactory();
    const previous = legacySnapshot();
    await access(indexedDB, "snapshot", previous);
    const originalPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      const request = originalPut.apply(this, args);
      if (args[1] === archiveKey)
        request.addEventListener("success", () => request.transaction!.abort());
      return request;
    });
    await expect(
      createIndexedDBStorage({ indexedDB, databaseName }).load(),
    ).rejects.toThrow(/abort/i);
    vi.restoreAllMocks();
    expect(await access(indexedDB, "snapshot")).toEqual(previous);
    expect(await access(indexedDB, archiveKey)).toBeUndefined();
  });

  it("does not replace or archive legacy snapshots with invalid Advocate records", async () => {
    const indexedDB = new IDBFactory();
    const previous = legacySnapshot();
    previous.workspaces.advocate.plan = "Family";
    await access(indexedDB, "snapshot", previous);
    await expect(
      createIndexedDBStorage({ indexedDB, databaseName }).load(),
    ).rejects.toThrow(/plan/i);
    expect(await access(indexedDB, "snapshot")).toEqual(previous);
    expect(await access(indexedDB, archiveKey)).toBeUndefined();
  });
});
