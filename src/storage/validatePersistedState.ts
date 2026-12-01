import { PLANS } from "../domain";
import type { AccountType } from "../types";
import type { PersistedWorkspaceState } from "./types";

type Validator = (value: unknown, path: string) => void;
type Schema = Record<string, Validator>;

function invalid(path: string, expected: string): never {
  throw new Error(`Invalid saved workspace at ${path}: expected ${expected}.`);
}

const string: Validator = (value, path) => {
  if (typeof value !== "string") invalid(path, "a string");
};

const boolean: Validator = (value, path) => {
  if (typeof value !== "boolean") invalid(path, "a boolean");
};

function optional(validate: Validator): Validator {
  return (value, path) => {
    if (value !== undefined) validate(value, path);
  };
}

function oneOf(allowed: readonly unknown[]): Validator {
  return (value, path) => {
    if (!allowed.includes(value)) invalid(path, `one of ${allowed.join(", ")}`);
  };
}

function object(value: unknown, path: string, schema: Schema) {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    invalid(path, "an object");
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!Object.hasOwn(schema, key))
      invalid(`${path}.${key}`, "a supported field");
  }
  for (const [key, validate] of Object.entries(schema))
    validate(record[key], `${path}.${key}`);
  return record;
}

function array(validate: Validator): Validator {
  return (value, path) => {
    if (!Array.isArray(value)) invalid(path, "an array");
    for (let index = 0; index < value.length; index++)
      validate(value[index], `${path}[${index}]`);
  };
}

function strings(...fields: string[]): Schema {
  return Object.fromEntries(fields.map((field) => [field, string]));
}

const hearing: Validator = (value, path) => {
  object(
    value,
    path,
    strings("id", "date", "proceeding", "notes", "next", "author", "created"),
  );
};

const caseRecord: Validator = (value, path) => {
  object(value, path, {
    ...strings(
      "id",
      "number",
      "party",
      "opposite",
      "court",
      "type",
      "hearing",
      "time",
      "proceeding",
      "advocate",
      "filed",
      "notes",
      "updated",
    ),
    status: oneOf(["Active", "Pending", "Closed", "Archived"]),
    shared: optional(boolean),
    history: array(hearing),
  });
};

const task: Validator = (value, path) => {
  object(value, path, {
    ...strings("id", "title", "caseId", "assignee", "due"),
    priority: oneOf(["High", "Medium", "Low"]),
    done: boolean,
  });
};

const reminder: Validator = (value, path) => {
  object(value, path, {
    ...strings("id", "title", "caseId", "date", "time"),
    done: boolean,
  });
};

const blob: Validator = (value, path) => {
  if (typeof Blob === "undefined" || !(value instanceof Blob))
    invalid(path, "a Blob containing the uploaded file");
};

const document: Validator = (value, path) => {
  const record = object(value, path, {
    ...strings("id", "name", "caseId", "category", "date", "uploader", "mime"),
    size: (size, field) => {
      if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 0)
        invalid(field, "a nonnegative byte count");
    },
    sample: optional(boolean),
    file: optional(blob),
  });
  if (record.sample === true) {
    if (record.file !== undefined)
      invalid(`${path}.file`, "no uploaded file for a sample document");
  } else {
    blob(record.file, `${path}.file`);
  }
};

const member: Validator = (value, path) => {
  object(value, path, {
    ...strings("id", "name", "email", "scope"),
    role: oneOf(["Owner", "Admin", "Advocate", "Assistant", "Viewer"]),
    status: oneOf(["Active", "Pending"]),
  });
};

const profile: Validator = (value, path) => {
  object(value, path, {
    ...strings(
      "name",
      "email",
      "phone",
      "enrollment",
      "association",
      "location",
      "proof",
      "image",
    ),
    bonusEligible: optional(boolean),
    verification: oneOf([
      "Incomplete",
      "Pending Verification",
      "Verified",
      "Rejected",
    ]),
  });
};

function workspace(account: AccountType): Validator {
  return (value, path) => {
    object(value, path, {
      name: string,
      plan: oneOf(PLANS[account].map((plan) => plan.name)),
      cases: array(caseRecord),
      tasks: array(task),
      reminders: array(reminder),
      documents: array(document),
      members: array(member),
      profile,
      notificationPreferences: (preferences, field) => {
        object(preferences, field, {
          hearings: boolean,
          tasks: boolean,
          updates: boolean,
        });
      },
      activity: array((activity, field) => {
        object(activity, field, strings("id", "text", "date"));
      }),
    });
  };
}

/** Validate the complete persisted boundary; unsupported fields are never retained. */
export function validatePersistedState(
  input: unknown,
): PersistedWorkspaceState {
  object(input, "snapshot", {
    version: oneOf([2]),
    account: oneOf(["advocate"]),
    workspaces: (value, path) => {
      object(value, path, {
        advocate: workspace("advocate"),
      });
    },
  });
  return input as PersistedWorkspaceState;
}
