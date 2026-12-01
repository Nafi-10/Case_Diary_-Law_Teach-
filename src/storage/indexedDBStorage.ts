import type { PersistedWorkspaceState, WorkspaceStorageAdapter } from "./types";
import { validatePersistedState } from "./validatePersistedState";
import { migrateSnapshot } from "./migrateSnapshot";

const STORE_NAME = "workspace";
const SNAPSHOT_KEY = "snapshot";
const LEGACY_ARCHIVE_KEY = "snapshot-v1-archive";

function storageError(message: string, cause?: unknown) {
  const detail = cause instanceof Error ? `: ${cause.message}` : "";
  return new Error(`${message}${detail}`, { cause });
}

function openDatabase(factory: IDBFactory | undefined, databaseName: string) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!factory) {
      reject(new Error("IndexedDB is unavailable in this browser."));
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      // A new database version also prevents older app tabs from saving a
      // version 1 snapshot over the migrated Advocate workspace.
      request = factory.open(databaseName, 2);
    } catch (error) {
      reject(storageError("Could not open IndexedDB", error));
      return;
    }
    let rejected = false;
    const fail = (error: Error) => {
      rejected = true;
      reject(error);
    };
    request.onerror = () =>
      fail(storageError("Could not open IndexedDB", request.error));
    request.onblocked = () =>
      fail(
        new Error(
          "IndexedDB open was blocked by another browser tab. Close that tab and retry.",
        ),
      );
    request.onupgradeneeded = () => {
      // An open request cannot be cancelled. Abort a late upgrade after a blocked error.
      if (rejected) {
        request.transaction?.abort();
        return;
      }
      try {
        if (!request.result.objectStoreNames.contains(STORE_NAME))
          request.result.createObjectStore(STORE_NAME);
      } catch (error) {
        request.transaction?.abort();
        fail(storageError("Could not initialize IndexedDB", error));
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      if (rejected) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

function transact<T>(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let transaction: IDBTransaction;
    try {
      transaction = database.transaction(STORE_NAME, mode);
    } catch (error) {
      reject(storageError("Could not start IndexedDB transaction", error));
      return;
    }
    let request: IDBRequest<T>;
    let failure: unknown;
    transaction.onerror = () => {
      failure ??= transaction.error;
    };
    transaction.onabort = () =>
      reject(
        storageError(
          "IndexedDB transaction aborted",
          failure ?? transaction.error,
        ),
      );
    // A successful request alone does not mean that its transaction committed.
    transaction.oncomplete = () => resolve(request.result);
    try {
      request = action(transaction.objectStore(STORE_NAME));
      request.onerror = () => {
        failure = request.error;
      };
    } catch (error) {
      failure = error;
      transaction.abort();
    }
  });
}

// Read, archive and replace within one transaction so concurrent tabs cannot
// expose a partial migration or overwrite the recovery copy.
function loadSnapshot(
  database: IDBDatabase,
): Promise<PersistedWorkspaceState | null> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    let snapshot: PersistedWorkspaceState | null = null;
    let failure: unknown;
    const abort = (error: unknown) => {
      failure = error;
      transaction.abort();
    };
    transaction.onerror = () => {
      failure ??= transaction.error;
    };
    transaction.onabort = () =>
      reject(
        storageError(
          "IndexedDB transaction aborted",
          failure ?? transaction.error,
        ),
      );
    transaction.oncomplete = () => resolve(snapshot);
    const request = store.getAll(SNAPSHOT_KEY);
    request.onsuccess = () => {
      if (request.result.length === 0) return;
      try {
        const restored = migrateSnapshot(request.result[0]);
        snapshot = restored.snapshot;
        if (restored.legacy) {
          const archive = store.getAll(LEGACY_ARCHIVE_KEY);
          archive.onsuccess = () => {
            try {
              // An older app tab may have written a version 1 record again.
              // Preserve both records instead of overwriting either copy.
              if (archive.result.length)
                throw new Error(
                  "An older app tab saved a legacy snapshot. Close older tabs before recovering local data.",
                );
              store.put(restored.legacy, LEGACY_ARCHIVE_KEY);
              store.put(restored.snapshot, SNAPSHOT_KEY);
            } catch (error) {
              abort(error);
            }
          };
        }
      } catch (error) {
        abort(error);
      }
    };
  });
}

export function createIndexedDBStorage(
  options: {
    indexedDB?: IDBFactory;
    databaseName?: string;
  } = {},
): WorkspaceStorageAdapter {
  const databaseName = options.databaseName ?? "case-diary-demo";

  async function run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
  ) {
    const database = await openDatabase(
      options.indexedDB ?? globalThis.indexedDB,
      databaseName,
    );
    try {
      return await transact(database, mode, action);
    } finally {
      database.close();
    }
  }

  return {
    name: "IndexedDB",
    persistent: true,
    async load() {
      const database = await openDatabase(
        options.indexedDB ?? globalThis.indexedDB,
        databaseName,
      );
      try {
        return await loadSnapshot(database);
      } finally {
        database.close();
      }
    },
    async save(state) {
      const snapshot = structuredClone(validatePersistedState(state));
      await run("readwrite", (store) => store.put(snapshot, SNAPSHOT_KEY));
    },
    async clear() {
      await run("readwrite", (store) => store.clear());
    },
  };
}
