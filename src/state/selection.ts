import type { WorkspaceStore, WorkspaceStoreState } from "./types";

export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every(
      (key) =>
        Object.prototype.hasOwnProperty.call(b, key) &&
        Object.is(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key],
        ),
    )
  );
}
export function createStoreSelection<T>(
  store: WorkspaceStore,
  selector: (state: WorkspaceStoreState) => T,
  equal: (a: T, b: T) => boolean = Object.is,
) {
  let previousState = store.getSnapshot();
  let selected = selector(previousState);
  const getSnapshot = () => {
    const nextState = store.getSnapshot();
    if (nextState !== previousState) {
      const next = selector(nextState);
      if (!equal(selected, next)) selected = next;
      previousState = nextState;
    }
    return selected;
  };
  return {
    getSnapshot,
    subscribe: (listener: () => void) =>
      store.subscribe(() => {
        const previous = selected;
        if (!Object.is(previous, getSnapshot())) listener();
      }),
  };
}
