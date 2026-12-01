import { validatePersistedState } from "./validatePersistedState";

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Legacy account data is retained for recovery, never merged into a chamber. */
export function migrateSnapshot(input: unknown) {
  if (record(input) && input.version === 1) {
    if (
      (input.account !== "advocate" && input.account !== "personal") ||
      Object.keys(input).some(
        (key) => !["version", "account", "workspaces"].includes(key),
      ) ||
      !record(input.workspaces) ||
      Object.keys(input.workspaces).some(
        (key) => !["advocate", "personal"].includes(key),
      )
    )
      throw new Error("Invalid legacy workspace snapshot.");
    return {
      snapshot: validatePersistedState({
        version: 2,
        account: "advocate",
        workspaces: { advocate: input.workspaces.advocate },
      }),
      legacy: input,
    };
  }
  return { snapshot: validatePersistedState(input), legacy: undefined };
}
