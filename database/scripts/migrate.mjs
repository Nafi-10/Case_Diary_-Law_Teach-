import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";

const { Client } = pg;
const defaultDirectory = fileURLToPath(
  new URL("../migrations/", import.meta.url),
);
const lockNamespace = 1128548690;
const lockKey = 1;

export async function discoverMigrations(directory = defaultDirectory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const migrations = [];
  const versions = new Set();
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.name.toLowerCase().endsWith(".sql")) continue;
    const match = /^(\d{4})_[a-z0-9][a-z0-9_]*\.sql$/.exec(entry.name);
    if (!entry.isFile() || !match || match[1] === "0000") {
      throw new Error(
        `Invalid migration filename: ${entry.name}. Expected NNNN_name.sql with a positive four-digit version.`,
      );
    }
    const version = match[1];
    if (versions.has(version))
      throw new Error(`Duplicate migration version: ${version}.`);
    versions.add(version);
    const content = await readFile(path.join(directory, entry.name));
    migrations.push({
      version,
      filename: entry.name,
      sha256: createHash("sha256").update(content).digest("hex"),
      sql: content.toString("utf8"),
    });
  }
  return migrations;
}

async function checkConnection(client) {
  const { rows } = await client.query(`
    SELECT current_setting('server_version_num')::integer AS version,
           current_user AS current_role, session_user AS login_role,
           (SELECT rolsuper FROM pg_catalog.pg_roles WHERE rolname = session_user) AS superuser,
           EXISTS (
             SELECT 1 FROM pg_catalog.pg_roles r
             WHERE r.rolname IN ('case_diary_app', 'case_diary_service')
               AND pg_catalog.pg_has_role(session_user, r.oid, 'MEMBER')
           ) AS runtime_member
  `);
  const connection = rows[0];
  if (connection.version < 170000)
    throw new Error("PostgreSQL 17 or newer is required.");
  if (connection.current_role !== connection.login_role)
    throw new Error(
      "Use a dedicated migration connection without an assumed role.",
    );
  if (
    ["case_diary_app", "case_diary_service", "case_diary_owner"].includes(
      connection.login_role,
    ) ||
    (!connection.superuser && connection.runtime_member)
  ) {
    throw new Error(
      "Runtime and object-owner roles cannot manage migration history; use a separate migration administrator.",
    );
  }
}

async function ensureTracking(client) {
  await client.query("BEGIN");
  try {
    await client.query("CREATE SCHEMA IF NOT EXISTS case_diary_migrations");
    const schema = await client.query(
      "SELECT pg_catalog.pg_get_userbyid(nspowner) = session_user AS owned FROM pg_catalog.pg_namespace WHERE nspname = 'case_diary_migrations'",
    );
    if (!schema.rows[0]?.owned)
      throw new Error(
        "Migration tracking schema must belong to the migration administrator.",
      );
    await client.query(
      "REVOKE ALL ON SCHEMA case_diary_migrations FROM PUBLIC",
    );
    await client.query(`
      CREATE TABLE IF NOT EXISTS case_diary_migrations.schema_migrations (
        version text PRIMARY KEY CHECK (version ~ '^[0-9]{4}$'),
        filename text NOT NULL UNIQUE,
        sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
        applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
      )
    `);
    const table = await client.query(
      "SELECT pg_catalog.pg_get_userbyid(relowner) = session_user AS owned FROM pg_catalog.pg_class WHERE oid = 'case_diary_migrations.schema_migrations'::regclass",
    );
    if (!table.rows[0]?.owned)
      throw new Error(
        "Migration tracking table must belong to the migration administrator.",
      );
    await client.query(
      "REVOKE ALL ON TABLE case_diary_migrations.schema_migrations FROM PUBLIC",
    );
    const roles = await client.query(
      "SELECT rolname FROM pg_catalog.pg_roles WHERE rolname IN ('case_diary_app', 'case_diary_service', 'case_diary_owner')",
    );
    for (const { rolname } of roles.rows) {
      await client.query(
        `REVOKE ALL ON SCHEMA case_diary_migrations FROM ${client.escapeIdentifier(rolname)}`,
      );
      await client.query(
        `REVOKE ALL ON TABLE case_diary_migrations.schema_migrations FROM ${client.escapeIdentifier(rolname)}`,
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  }
}

async function appliedMigrations(client) {
  const exists = await client.query(
    "SELECT pg_catalog.to_regclass('case_diary_migrations.schema_migrations') AS relation",
  );
  if (exists.rows[0].relation === null) return [];
  // Permission and connection errors propagate; only an absent relation is empty history.
  const result = await client.query(
    "SELECT version, filename, sha256, applied_at FROM case_diary_migrations.schema_migrations ORDER BY version",
  );
  return result.rows;
}

function validateHistory(migrations, applied) {
  const filesByVersion = new Map(
    migrations.map((migration) => [migration.version, migration]),
  );
  const appliedVersions = new Set();
  for (const record of applied) {
    const file = filesByVersion.get(record.version);
    if (!file)
      throw new Error(
        `Applied migration ${record.version} is missing from the migration directory.`,
      );
    if (file.filename !== record.filename)
      throw new Error(
        `Applied migration ${record.version} has a changed filename; renaming applied migrations is forbidden.`,
      );
    if (file.sha256 !== record.sha256)
      throw new Error(
        `Checksum mismatch for applied migration ${record.filename}; restore it and add a new forward migration.`,
      );
    appliedVersions.add(record.version);
  }
  const pending = migrations.filter(
    (migration) => !appliedVersions.has(migration.version),
  );
  const latest = applied.at(-1)?.version;
  if (latest && pending.some((migration) => migration.version < latest)) {
    throw new Error(
      "Out-of-order migration: new migrations must have a version greater than every applied migration.",
    );
  }
  return pending;
}

async function withMigrationLock(client, operation) {
  await checkConnection(client);
  await client.query("SELECT pg_catalog.pg_advisory_lock($1, $2)", [
    lockNamespace,
    lockKey,
  ]);
  let failure;
  let result;
  try {
    result = await operation();
  } catch (error) {
    failure = error;
  }
  try {
    await client.query("SELECT pg_catalog.pg_advisory_unlock($1, $2)", [
      lockNamespace,
      lockKey,
    ]);
  } catch (unlockError) {
    failure ??= unlockError;
  }
  if (failure) throw failure;
  return result;
}

/** Pass a dedicated connected pg.Client, never a pool or an open transaction. */
export async function migrate(client, { directory = defaultDirectory } = {}) {
  const migrations = await discoverMigrations(directory);
  return withMigrationLock(client, async () => {
    await ensureTracking(client);
    const previous = await appliedMigrations(client);
    const pending = validateHistory(migrations, previous);
    const applied = [];
    for (const migration of pending) {
      await client.query("BEGIN");
      try {
        await client.query(migration.sql);
        // Migration files deliberately SET LOCAL ROLE to the object owner.
        // History always belongs to, and is written by, the login administrator.
        await client.query("RESET ROLE");
        await client.query(
          "INSERT INTO case_diary_migrations.schema_migrations (version, filename, sha256) VALUES ($1, $2, $3)",
          [migration.version, migration.filename, migration.sha256],
        );
        await client.query("COMMIT");
        applied.push(migration.filename);
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw new Error(
          `Migration ${migration.filename} failed${error.code ? ` (${error.code})` : ""}: ${error.message}`,
          { cause: error },
        );
      }
    }
    return {
      applied,
      alreadyApplied: previous.map((record) => record.filename),
    };
  });
}

/** Read-only: verifies checksums/history without creating tracking objects. */
export async function migrationStatus(
  client,
  { directory = defaultDirectory } = {},
) {
  const migrations = await discoverMigrations(directory);
  return withMigrationLock(client, async () => {
    const applied = await appliedMigrations(client);
    const pending = validateHistory(migrations, applied);
    return {
      applied,
      pending: pending.map(({ version, filename, sha256 }) => ({
        version,
        filename,
        sha256,
      })),
    };
  });
}

export function safeDatabaseError(error, connectionString) {
  let message =
    error instanceof Error ? error.message : "Unknown database error.";
  if (connectionString) {
    message = message.replaceAll(connectionString, "[database URL redacted]");
    try {
      const password = new URL(connectionString).password;
      if (password)
        message = message
          .replaceAll(password, "[redacted]")
          .replaceAll(decodeURIComponent(password), "[redacted]");
    } catch {
      /* Never print the invalid URL. */
    }
  }
  return message.replace(
    /postgres(?:ql)?:\/\/[^\s]+/gi,
    "[database URL redacted]",
  );
}

async function main() {
  const command = process.argv[2] ?? "up";
  if (
    !["up", "status", "--status"].includes(command) ||
    process.argv.length > 3
  )
    throw new Error("Usage: node database/scripts/migrate.mjs [up|status]");
  if (!process.env.DATABASE_URL)
    throw new Error(
      "Set DATABASE_URL to a dedicated PostgreSQL 17+ database using migration administrator credentials.",
    );
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000,
  });
  try {
    await client.connect();
    if (command === "up") {
      const result = await migrate(client);
      for (const filename of result.applied) console.log(`Applied ${filename}`);
      console.log(
        result.applied.length
          ? `${result.applied.length} migration(s) applied.`
          : "Database is up to date.",
      );
    } else {
      const result = await migrationStatus(client);
      for (const migration of result.applied)
        console.log(`Applied ${migration.filename}`);
      for (const migration of result.pending)
        console.log(`Pending ${migration.filename}`);
      console.log(
        `${result.applied.length} applied; ${result.pending.length} pending.`,
      );
    }
  } finally {
    await client.end();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  try {
    await main();
  } catch (error) {
    console.error(
      `Database migration error: ${safeDatabaseError(error, process.env.DATABASE_URL)}`,
    );
    process.exitCode = 1;
  }
}
