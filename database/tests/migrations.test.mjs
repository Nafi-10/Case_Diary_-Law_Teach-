import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import pg from "pg";
import {
  discoverMigrations,
  migrate,
  migrationStatus,
  safeDatabaseError,
} from "../scripts/migrate.mjs";

const { Client } = pg;

test("redacts database URLs and encoded or decoded passwords from command errors", () => {
  const url = "postgresql://migrator:unique%40secret@127.0.0.1:5432/example";
  const message = safeDatabaseError(
    new Error(
      `Cannot connect to ${url}; password unique@secret; encoded unique%40secret`,
    ),
    url,
  );
  assert.ok(!message.includes(url));
  assert.ok(!message.includes("unique@secret"));
  assert.ok(!message.includes("unique%40secret"));
  assert.match(message, /Cannot connect/);
});

test("rejects malformed SQL filenames instead of silently omitting a migration", async (t) => {
  const directory = await mkdtemp(
    path.join(tmpdir(), "case-diary-migrations-"),
  );
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(path.join(directory, "1_missing_padding.sql"), "SELECT 1;");
  await assert.rejects(discoverMigrations(directory), /filename/i);
});

async function fixture(
  t,
  files = {
    "0001_first.sql": "CREATE TABLE first_table (id integer PRIMARY KEY);",
  },
) {
  assert.ok(
    process.env.DATABASE_TEST_ADMIN_URL,
    "Run this suite with npm run test:db.",
  );
  const directory = await mkdtemp(
    path.join(tmpdir(), "case-diary-migrations-"),
  );
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const [filename, sql] of Object.entries(files)) {
    await writeFile(path.join(directory, filename), sql);
  }
  const databaseName = `case_diary_migration_${randomBytes(10).toString("hex")}`;
  const admin = new Client({
    connectionString: process.env.DATABASE_TEST_ADMIN_URL,
  });
  await admin.connect();
  await admin.query(
    `CREATE DATABASE ${admin.escapeIdentifier(databaseName)} TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`,
  );
  const connectionUrl = new URL(process.env.DATABASE_TEST_ADMIN_URL);
  connectionUrl.pathname = `/${databaseName}`;
  connectionUrl.searchParams.delete("database");
  connectionUrl.searchParams.delete("dbname");
  const clients = [];
  t.after(async () => {
    try {
      await Promise.all(clients.map((client) => client.end()));
      await admin.query(
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()",
        [databaseName],
      );
      await admin.query(
        `DROP DATABASE ${admin.escapeIdentifier(databaseName)}`,
      );
    } finally {
      await admin.end();
    }
  });
  async function connect() {
    const client = new Client({ connectionString: connectionUrl.toString() });
    await client.connect();
    clients.push(client);
    return client;
  }
  return { client: await connect(), connect, directory };
}

test("applies sorted migrations once and reports pending migrations without applying them", async (t) => {
  const { client, directory } = await fixture(t, {
    "0002_second.sql": "ALTER TABLE first_table ADD COLUMN description text;",
    "0001_first.sql": "CREATE TABLE first_table (id integer PRIMARY KEY);",
  });
  const before = await migrationStatus(client, { directory });
  assert.deepEqual(
    before.pending.map((entry) => entry.filename),
    ["0001_first.sql", "0002_second.sql"],
  );
  assert.equal(
    (
      await client.query(
        "SELECT to_regclass('case_diary_migrations.schema_migrations') AS name",
      )
    ).rows[0].name,
    null,
  );
  const first = await migrate(client, { directory });
  assert.deepEqual(first.applied, ["0001_first.sql", "0002_second.sql"]);
  assert.equal(
    (await client.query("SELECT description FROM first_table")).rowCount,
    0,
  );
  assert.deepEqual((await migrate(client, { directory })).applied, []);
  const history = await client.query(
    "SELECT version, sha256, applied_at FROM case_diary_migrations.schema_migrations ORDER BY version",
  );
  assert.deepEqual(
    history.rows.map((row) => row.version),
    ["0001", "0002"],
  );
  assert.ok(
    history.rows.every(
      (row) =>
        /^[a-f0-9]{64}$/.test(row.sha256) && row.applied_at instanceof Date,
    ),
  );
  assert.equal(
    (await migrationStatus(client, { directory })).pending.length,
    0,
  );
});

test("rejects a changed applied file before applying a new file", async (t) => {
  const { client, directory } = await fixture(t);
  await migrate(client, { directory });
  await writeFile(
    path.join(directory, "0001_first.sql"),
    "CREATE TABLE changed_table (id integer);",
  );
  await writeFile(
    path.join(directory, "0002_next.sql"),
    "CREATE TABLE should_not_exist (id integer);",
  );
  await assert.rejects(migrate(client, { directory }), /checksum/i);
  assert.equal(
    (await client.query("SELECT to_regclass('should_not_exist') AS name"))
      .rows[0].name,
    null,
  );
});

test("rejects missing and renamed applied migrations", async (t) => {
  const { client, directory } = await fixture(t);
  await migrate(client, { directory });
  const sql = await readFile(path.join(directory, "0001_first.sql"), "utf8");
  await rm(path.join(directory, "0001_first.sql"));
  await assert.rejects(migrate(client, { directory }), /missing/i);
  await writeFile(path.join(directory, "0001_renamed.sql"), sql);
  await assert.rejects(migrate(client, { directory }), /filename|renamed/i);
});

test("rejects a newly inserted older version and duplicate version numbers", async (t) => {
  const { client, directory } = await fixture(t, {
    "0002_second.sql": "CREATE TABLE second_table (id integer);",
  });
  await migrate(client, { directory });
  await writeFile(
    path.join(directory, "0001_older.sql"),
    "CREATE TABLE older_table (id integer);",
  );
  await assert.rejects(migrate(client, { directory }), /order/i);
  await writeFile(path.join(directory, "0002_duplicate.sql"), "SELECT 1;");
  await assert.rejects(migrate(client, { directory }), /duplicate/i);
});

test("rolls back every statement and history row in a failed migration, then retries safely", async (t) => {
  const { client, directory } = await fixture(t, {
    "0001_first.sql": "CREATE TABLE first_table (id integer PRIMARY KEY);",
    "0002_failure.sql":
      "CREATE TABLE rolled_back_table (id integer); INSERT INTO first_table VALUES (1); SELECT * FROM nonexistent_test_relation;",
  });
  await assert.rejects(migrate(client, { directory }), /0002_failure.sql/);
  assert.equal(
    (await client.query("SELECT to_regclass('rolled_back_table') AS name"))
      .rows[0].name,
    null,
  );
  assert.equal((await client.query("SELECT * FROM first_table")).rowCount, 0);
  assert.equal(
    (
      await client.query(
        "SELECT * FROM case_diary_migrations.schema_migrations",
      )
    ).rowCount,
    1,
  );
  await writeFile(
    path.join(directory, "0002_failure.sql"),
    "CREATE TABLE rolled_back_table (id integer);",
  );
  assert.deepEqual((await migrate(client, { directory })).applied, [
    "0002_failure.sql",
  ]);
});

test("serializes two independent migration sessions so each file executes only once", async (t) => {
  const { client, connect, directory } = await fixture(t, {
    "0001_first.sql":
      "CREATE TABLE execution_count (id integer); INSERT INTO execution_count VALUES (1); SELECT pg_sleep(0.15);",
  });
  const second = await connect();
  const results = await Promise.all([
    migrate(client, { directory }),
    migrate(second, { directory }),
  ]);
  assert.equal(results.flatMap((result) => result.applied).length, 1);
  assert.equal(
    (await client.query("SELECT * FROM execution_count")).rowCount,
    1,
  );
});

test("does not reinterpret a permission error as an absent migration history", async (t) => {
  const { client, directory } = await fixture(t);
  await migrate(client, { directory });
  await client.query("SET ROLE pg_monitor");
  try {
    await assert.rejects(
      migrationStatus(client, { directory }),
      /role|permission|runtime/i,
    );
  } finally {
    await client.query("RESET ROLE");
  }
});

test("retiring personal workspaces preserves legacy records and closes runtime access", async (t) => {
  const migrations = await discoverMigrations();
  const historical = migrations.filter((entry) => entry.version <= "0006");
  const { client, connect, directory } = await fixture(
    t,
    Object.fromEntries(historical.map((entry) => [entry.filename, entry.sql])),
  );
  await migrate(client, { directory });
  const owner = randomUUID();
  const invitee = randomUUID();
  await client.query(
    `INSERT INTO app.users(id,auth_provider,auth_subject,email,email_verified_at,display_name)
    VALUES($1,'test',$2,'legacy@example.invalid',now(),'Legacy owner'),
          ($3,'test',$4,'invitee@example.invalid',now(),'Invited advocate')`,
    [owner, owner, invitee, invitee],
  );
  await client.query("BEGIN");
  await client.query("SELECT set_config('app.user_id',$1,true)", [owner]);
  const personal = (
    await client.query(
      "SELECT app.create_workspace('Legacy personal','personal') AS id",
    )
  ).rows[0].id;
  const advocate = (
    await client.query(
      "SELECT app.create_workspace('Existing chamber','advocate') AS id",
    )
  ).rows[0].id;
  await client.query("COMMIT");
  await client.query(
    "UPDATE app.workspace_entitlements SET member_limit=5 WHERE workspace_id=$1",
    [personal],
  );
  const legacyCase = (
    await client.query(
      `INSERT INTO app.cases(workspace_id,case_number,title,created_by)
    VALUES($1,'LEGACY-1','Preserve original case',$2) RETURNING id`,
      [personal, owner],
    )
  ).rows[0].id;
  const chamberCase = (
    await client.query(
      `INSERT INTO app.cases(workspace_id,case_number,title,created_by)
    VALUES($1,'CHAMBER-1','Current chamber case',$2) RETURNING id`,
      [advocate, owner],
    )
  ).rows[0].id;
  await client.query(
    `INSERT INTO app.case_access_grants(workspace_id,case_id,grantee_workspace_id,grantee_user_id,granted_by)
    VALUES($1,$2,$3,$4,$4),($3,$5,$1,$4,$4)`,
    [personal, legacyCase, advocate, owner, chamberCase],
  );
  await client.query(
    `INSERT INTO app.documents(workspace_id,case_id,title,created_by)
    VALUES($1,$2,'Legacy file metadata',$3)`,
    [personal, legacyCase, owner],
  );
  const subscription = (
    await client.query(
      `INSERT INTO app.subscriptions(workspace_id,plan_version_id,provider)
    SELECT workspace_id,plan_version_id,'legacy-test' FROM app.workspace_entitlements WHERE workspace_id=$1 RETURNING id`,
      [personal],
    )
  ).rows[0].id;
  await client.query(
    `INSERT INTO app.invoices(workspace_id,subscription_id,number,amount_minor)
    VALUES($1,$2,'LEGACY-INVOICE',19900)`,
    [personal, subscription],
  );
  const token = randomBytes(32);
  await client.query(
    `INSERT INTO app.invitations(workspace_id,email,role,case_scope,token_hash,expires_at,invited_by)
    VALUES($1,'invitee@example.invalid','viewer','all',$2,now()+interval '1 day',$3)`,
    [personal, token, owner],
  );

  async function legacySnapshot() {
    const tables = (
      await client.query(`SELECT table_name FROM information_schema.columns
      WHERE table_schema='app' AND column_name='workspace_id' ORDER BY table_name`)
    ).rows;
    const snapshot = {};
    for (const { table_name: name } of tables) {
      snapshot[name] = (
        await client.query(
          `SELECT to_jsonb(t) AS record FROM app.${client.escapeIdentifier(name)} t
        WHERE workspace_id=$1 ORDER BY to_jsonb(t)::text`,
          [personal],
        )
      ).rows;
    }
    snapshot.workspaces = (
      await client.query(
        "SELECT to_jsonb(t) AS record FROM app.workspaces t WHERE id=$1",
        [personal],
      )
    ).rows;
    return snapshot;
  }
  const before = await legacySnapshot();
  const personalPlans = (
    await client.query(
      "SELECT id FROM app.plans WHERE kind='personal' ORDER BY id",
    )
  ).rows;
  const versions = (
    await client.query(
      "SELECT to_jsonb(v) AS record FROM app.plan_versions v ORDER BY id",
    )
  ).rows;
  for (const entry of migrations.filter((entry) => entry.version > "0006")) {
    await writeFile(path.join(directory, entry.filename), entry.sql);
  }
  await migrate(client, { directory });

  assert.deepEqual(
    await legacySnapshot(),
    before,
    "Retirement must not delete, rewrite or reclassify legacy tenant records.",
  );
  assert.deepEqual(
    (
      await client.query(
        "SELECT id FROM app.plans WHERE kind='personal' AND NOT active ORDER BY id",
      )
    ).rows,
    personalPlans,
  );
  assert.deepEqual(
    (
      await client.query(
        "SELECT to_jsonb(v) AS record FROM app.plan_versions v WHERE id=ANY($1::uuid[]) ORDER BY id",
        [versions.map(({ record }) => record.id)],
      )
    ).rows,
    versions,
  );
  assert.equal(
    (
      await client.query("SELECT kind FROM app.workspaces WHERE id=$1", [
        personal,
      ])
    ).rows[0].kind,
    "personal",
  );

  async function asRole(role, actor, workspace, action) {
    const connection = await connect();
    await connection.query("BEGIN");
    await connection.query(`SET LOCAL ROLE ${role}`);
    await connection.query(
      "SELECT set_config('app.user_id',$1,true), set_config('app.workspace_id',$2,true)",
      [actor, workspace],
    );
    try {
      return await action(connection);
    } finally {
      await connection.query("ROLLBACK");
    }
  }
  await asRole("case_diary_app", owner, personal, async (connection) => {
    for (const table of [
      "workspaces",
      "cases",
      "documents",
      "subscriptions",
      "invitations",
    ]) {
      assert.equal(
        (await connection.query(`SELECT id FROM app.${table}`)).rowCount,
        0,
        `${table} must be unavailable to a retired workspace`,
      );
    }
    assert.equal(
      (
        await connection.query("SELECT private.can_case($1,$2) AS allowed", [
          advocate,
          chamberCase,
        ])
      ).rows[0].allowed,
      false,
    );
    assert.equal(
      (await connection.query("SELECT * FROM app.member_directory()")).rowCount,
      0,
    );
  });
  await asRole("case_diary_app", owner, advocate, async (connection) => {
    assert.deepEqual(
      (await connection.query("SELECT id FROM app.cases")).rows,
      [{ id: chamberCase }],
    );
    assert.equal(
      (
        await connection.query("SELECT private.can_case($1,$2) AS allowed", [
          personal,
          legacyCase,
        ])
      ).rows[0].allowed,
      false,
    );
  });
  await asRole("case_diary_service", owner, personal, async (connection) => {
    for (const table of [
      "workspaces",
      "workspace_entitlements",
      "subscriptions",
      "invoices",
      "outbox_events",
    ]) {
      const key = table === "workspaces" ? "id" : "workspace_id";
      assert.equal(
        (
          await connection.query(`SELECT * FROM app.${table} WHERE ${key}=$1`, [
            personal,
          ])
        ).rowCount,
        0,
      );
    }
    assert.equal(
      (
        await connection.query(
          "UPDATE app.subscriptions SET status='cancelled' WHERE workspace_id=$1",
          [personal],
        )
      ).rowCount,
      0,
    );
  });
  await assert.rejects(
    asRole("case_diary_app", invitee, personal, (connection) =>
      connection.query("SELECT app.accept_invitation($1)", [token]),
    ),
    { code: "42501" },
  );
  await assert.rejects(
    client.query("UPDATE app.workspaces SET kind='advocate' WHERE id=$1", [
      personal,
    ]),
    { code: "23514" },
  );
  await assert.rejects(
    client.query(
      `INSERT INTO app.subscriptions(workspace_id,plan_version_id,provider,status)
    SELECT workspace_id,plan_version_id,'retired-new','cancelled' FROM app.workspace_entitlements WHERE workspace_id=$1`,
      [personal],
    ),
    { code: "23514" },
  );
  // A database recovery administrator can still inspect and settle original history.
  assert.equal(
    (
      await client.query(
        "UPDATE app.subscriptions SET status='cancelled' WHERE workspace_id=$1",
        [personal],
      )
    ).rowCount,
    1,
  );
  assert.equal(
    (
      await client.query("SELECT kind FROM app.workspaces WHERE id=$1", [
        personal,
      ])
    ).rows[0].kind,
    "personal",
  );
});

test("updated advocate prices append versions without rewriting purchased plans or entitlements", async (t) => {
  const migrations = await discoverMigrations();
  const { client, directory } = await fixture(
    t,
    Object.fromEntries(
      migrations
        .filter((entry) => entry.version <= "0007")
        .map((entry) => [entry.filename, entry.sql]),
    ),
  );
  await migrate(client, { directory });
  const owner = randomUUID();
  await client.query(
    `INSERT INTO app.users(id,auth_provider,auth_subject,email,display_name)
    VALUES($1,'test',$2,'billing@example.invalid','Existing subscriber')`,
    [owner, owner],
  );
  for (const [code, cases, members] of [
    ["advocate_pro", 500, 6],
    ["advocate_max", 2000, 10],
  ]) {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_id',$1,true)", [owner]);
    const workspace = (
      await client.query("SELECT app.create_workspace($1,'advocate') AS id", [
        code,
      ])
    ).rows[0].id;
    const originalVersion = (
      await client.query(
        `SELECT v.id FROM app.plan_versions v
      JOIN app.plans p ON p.id=v.plan_id WHERE p.code=$1 AND v.version=1`,
        [code],
      )
    ).rows[0].id;
    await client.query(
      `UPDATE app.workspace_entitlements SET plan_version_id=$2,active_case_limit=$3,member_limit=$4
      WHERE workspace_id=$1`,
      [workspace, originalVersion, cases, members],
    );
    await client.query(
      `INSERT INTO app.subscriptions(workspace_id,plan_version_id,provider)
      VALUES($1,$2,'existing-test')`,
      [workspace, originalVersion],
    );
    await client.query("COMMIT");
  }
  const originalVersions = (
    await client.query(
      "SELECT to_jsonb(v) AS record FROM app.plan_versions v ORDER BY id",
    )
  ).rows;
  const originalEntitlements = (
    await client.query(
      "SELECT to_jsonb(e) AS record FROM app.workspace_entitlements e ORDER BY workspace_id",
    )
  ).rows;
  const originalSubscriptions = (
    await client.query(
      "SELECT to_jsonb(s) AS record FROM app.subscriptions s ORDER BY workspace_id,id",
    )
  ).rows;
  for (const entry of migrations.filter((entry) => entry.version > "0007")) {
    await writeFile(path.join(directory, entry.filename), entry.sql);
  }
  await migrate(client, { directory });
  assert.deepEqual(
    (
      await client.query(
        "SELECT to_jsonb(v) AS record FROM app.plan_versions v WHERE id=ANY($1::uuid[]) ORDER BY id",
        [originalVersions.map(({ record }) => record.id)],
      )
    ).rows,
    originalVersions,
  );
  assert.deepEqual(
    (
      await client.query(
        "SELECT to_jsonb(e) AS record FROM app.workspace_entitlements e ORDER BY workspace_id",
      )
    ).rows,
    originalEntitlements,
  );
  assert.deepEqual(
    (
      await client.query(
        "SELECT to_jsonb(s) AS record FROM app.subscriptions s ORDER BY workspace_id,id",
      )
    ).rows,
    originalSubscriptions,
  );
  const added = await client.query(
    `SELECT p.code,v.version,v.price_minor,v.active_case_limit,v.member_limit
    FROM app.plan_versions v JOIN app.plans p ON p.id=v.plan_id
    WHERE NOT(v.id=ANY($1::uuid[])) ORDER BY p.code`,
    [originalVersions.map(({ record }) => record.id)],
  );
  assert.deepEqual(added.rows, [
    {
      code: "advocate_max",
      version: 2,
      price_minor: "249900",
      active_case_limit: 2000,
      member_limit: 10,
    },
    {
      code: "advocate_pro",
      version: 2,
      price_minor: "149900",
      active_case_limit: 500,
      member_limit: 5,
    },
  ]);
  // The new versions are selectable for an explicit service transition; the
  // migration itself leaves every existing customer on the purchased version.
  const proVersion = (
    await client.query(`SELECT v.id FROM app.plan_versions v JOIN app.plans p ON p.id=v.plan_id
    WHERE p.code='advocate_pro' ORDER BY v.version DESC LIMIT 1`)
  ).rows[0].id;
  const proWorkspace = originalEntitlements.find(
    ({ record }) => record.member_limit === 6,
  ).record.workspace_id;
  await client.query("BEGIN");
  await client.query("SET LOCAL ROLE case_diary_service");
  const selected = await client.query(
    `UPDATE app.workspace_entitlements SET plan_version_id=$2,active_case_limit=500,member_limit=5
    WHERE workspace_id=$1 RETURNING plan_version_id,active_case_limit,member_limit`,
    [proWorkspace, proVersion],
  );
  assert.deepEqual(selected.rows, [
    { plan_version_id: proVersion, active_case_limit: 500, member_limit: 5 },
  ]);
  await client.query("ROLLBACK");
});
