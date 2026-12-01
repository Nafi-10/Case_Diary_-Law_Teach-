import childProcess from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";
import { migrate, safeDatabaseError } from "./migrate.mjs";

const { Client } = pg;
const projectDirectory = fileURLToPath(new URL("../../", import.meta.url));

// embedded-postgres 18.6 does not expose spawn options. Keep all native helper
// windows hidden in this test-only process, including its taskkill cleanup.
if (process.platform === "win32") {
  const originalSpawn = childProcess.spawn;
  childProcess.spawn = (command, args, options) =>
    originalSpawn(command, args, { ...options, windowsHide: true });
  syncBuiltinESMExports();
}

async function availablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}

export async function createTestDatabase(adminUrl) {
  const url = new URL(adminUrl);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("TEST_DATABASE_URL must be a PostgreSQL URL.");
  const name = `case_diary_test_${randomBytes(12).toString("hex")}`;
  const admin = new Client({
    connectionString: adminUrl,
    connectionTimeoutMillis: 10000,
  });
  await admin.connect();
  let created = false;
  let disposed = false;
  try {
    await admin.query(
      `CREATE DATABASE ${admin.escapeIdentifier(name)} TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`,
    );
    created = true;
  } catch (error) {
    await admin.end();
    throw error;
  }
  url.pathname = `/${name}`;
  url.searchParams.delete("database");
  url.searchParams.delete("dbname");
  return {
    name,
    url: url.toString(),
    async dispose() {
      if (disposed) return;
      disposed = true;
      try {
        // Only the random database successfully created by this invocation is
        // eligible for termination/drop. The supplied source database is untouched.
        if (!created || !/^case_diary_test_[a-f0-9]{24}$/.test(name))
          throw new Error("Refusing unsafe test database cleanup.");
        await admin.query(
          "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()",
          [name],
        );
        await admin.query(`DROP DATABASE ${admin.escapeIdentifier(name)}`);
      } finally {
        await admin.end();
      }
    },
  };
}

function safeError(error) {
  return safeDatabaseError(error, process.env.TEST_DATABASE_URL);
}

async function startServer(binaries, dataDirectory, port, recordLog) {
  const server = childProcess.spawn(
    binaries.postgres,
    [
      "-D",
      dataDirectory,
      "-p",
      String(port),
      "-h",
      "127.0.0.1",
      "-c",
      "password_encryption=scram-sha-256",
    ],
    {
      windowsHide: true,
      env: { ...process.env, LC_MESSAGES: "C" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const ready = new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () =>
        reject(
          new Error("Temporary PostgreSQL did not start within 30 seconds."),
        ),
      30000,
    );
    server.once("error", reject);
    server.once("exit", (code) => {
      clearTimeout(timeout);
      reject(
        new Error(`Temporary PostgreSQL exited during startup (${code}).`),
      );
    });
    server.stdout.on("data", (data) => recordLog(data.toString()));
    server.stderr.on("data", (data) => {
      const message = data.toString();
      recordLog(message);
      if (message.includes("database system is ready to accept connections")) {
        clearTimeout(timeout);
        resolve();
      }
    });
  });
  return { server, ready };
}

async function stopServer(binaries, dataDirectory, server) {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  // pg_ctl targets this invocation's private data directory. The package's
  // Windows taskkill/exit listener can hang, so we manage shutdown explicitly.
  await new Promise((resolve, reject) => {
    childProcess.execFile(
      binaries.pg_ctl,
      ["stop", "-D", dataDirectory, "-m", "fast", "-w", "-t", "10"],
      { windowsHide: true, timeout: 15000 },
      (error) => (error ? reject(error) : resolve()),
    );
  });
}

async function removeTemporaryDirectory(directory) {
  const relative = path.relative(
    path.resolve(tmpdir()),
    path.resolve(directory),
  );
  if (
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !/^case-diary-postgres-[^/\\]+$/.test(relative)
  )
    throw new Error("Refusing unsafe temporary directory cleanup.");
  await rm(directory, {
    recursive: true,
    force: true,
    maxRetries: 20,
    retryDelay: 100,
  });
}

export async function runDatabaseTests({ migrationsOnly = false } = {}) {
  let embedded;
  let binaries;
  let server;
  let temporaryDirectory;
  let database;
  let adminUrl = process.env.TEST_DATABASE_URL;
  let logs = [];
  let result = 1;
  let failure;
  const cleanupErrors = [];
  let cleanupPromise;
  const cleanup = () => {
    cleanupPromise ??= (async () => {
      try {
        await database?.dispose();
      } catch (error) {
        cleanupErrors.push(error);
      }
      try {
        if (server)
          await stopServer(
            binaries,
            path.join(temporaryDirectory, "data"),
            server,
          );
        if (temporaryDirectory)
          await removeTemporaryDirectory(temporaryDirectory);
      } catch (error) {
        cleanupErrors.push(error);
      }
    })();
    return cleanupPromise;
  };
  try {
    if (!adminUrl) {
      const { default: EmbeddedPostgres } = await import("embedded-postgres");
      const platform =
        process.platform === "win32" ? "windows" : process.platform;
      binaries = await import(`@embedded-postgres/${platform}-${process.arch}`);
      temporaryDirectory = await mkdtemp(
        path.join(tmpdir(), "case-diary-postgres-"),
      );
      const port = await availablePort();
      const password = randomBytes(24).toString("hex");
      const recordLog = (message) => {
        logs = [...logs.slice(-9), String(message)];
      };
      embedded = new EmbeddedPostgres({
        databaseDir: path.join(temporaryDirectory, "data"),
        user: "postgres",
        password,
        port,
        authMethod: "scram-sha-256",
        persistent: true,
        createPostgresUser: false,
        autoRehydrateSymlinks: true,
        initdbFlags: ["--encoding=UTF8", "--locale=C"],
        postgresFlags: [
          "-h",
          "127.0.0.1",
          "-c",
          "password_encryption=scram-sha-256",
        ],
        onLog: recordLog,
        onError: recordLog,
      });
      // Keep the package's SIGINT/SIGTERM exit hook, but make it use the same
      // idempotent, owned-resource cleanup as the normal finally path.
      embedded.stop = cleanup;
      await embedded.initialise();
      const startup = await startServer(
        binaries,
        path.join(temporaryDirectory, "data"),
        port,
        recordLog,
      );
      server = startup.server;
      await startup.ready;
      adminUrl = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
    }
    database = await createTestDatabase(adminUrl);
    const client = new Client({ connectionString: database.url });
    try {
      await client.connect();
      const { rows } = await client.query("SHOW server_version");
      console.log(
        `Running isolated database tests on PostgreSQL ${rows[0].server_version}.`,
      );
      if (!migrationsOnly) {
        const result = await migrate(client);
        console.log(
          `Applied ${result.applied.length} migration(s) to the temporary test database.`,
        );
      }
    } finally {
      await client.end();
    }
    const testDirectory = path.join(projectDirectory, "database", "tests");
    const files = (await readdir(testDirectory))
      .filter(
        (name) =>
          name.endsWith(".test.mjs") &&
          (!migrationsOnly || name === "migrations.test.mjs"),
      )
      .sort()
      .map((name) => path.join(testDirectory, name));
    if (!files.length) throw new Error("No database tests were found.");
    result = await new Promise((resolve, reject) => {
      const child = childProcess.spawn(
        process.execPath,
        ["--test", "--test-concurrency=1", ...files],
        {
          cwd: projectDirectory,
          stdio: "inherit",
          windowsHide: true,
          env: {
            ...process.env,
            DATABASE_TEST_URL: database.url,
            DATABASE_TEST_ADMIN_URL: adminUrl,
          },
        },
      );
      child.once("error", reject);
      child.once("exit", (code, signal) =>
        signal
          ? reject(
              new Error(`Database test process exited with signal ${signal}.`),
            )
          : resolve(code ?? 1),
      );
    });
  } catch (error) {
    if (embedded && !database && logs.length) console.error(logs.join("\n"));
    failure = error;
  } finally {
    await cleanup();
  }
  if (cleanupErrors.length) {
    throw new AggregateError(
      [...(failure ? [failure] : []), ...cleanupErrors],
      `${failure ? `${safeError(failure)}; ` : ""}Test cleanup failed: ${cleanupErrors.map(safeError).join("; ")}`,
    );
  }
  if (failure) throw failure;
  return result;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const options = process.argv.slice(2);
  if (options.some((option) => option !== "--migrations-only")) {
    console.error(
      "Usage: node database/scripts/test-postgres.mjs [--migrations-only]",
    );
    process.exitCode = 1;
  } else {
    try {
      process.exitCode = await runDatabaseTests({
        migrationsOnly: options.includes("--migrations-only"),
      });
    } catch (error) {
      console.error(`Database tests failed: ${safeError(error)}`);
      process.exitCode = 1;
    }
  }
}
