import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";

const { Client } = pg;
assert.ok(
  process.env.DATABASE_TEST_URL,
  "Run PostgreSQL integration tests with npm run test:db. DATABASE_TEST_URL must identify the migrated isolated test database.",
);

async function connect() {
  const client = new Client({
    connectionString: process.env.DATABASE_TEST_URL,
  });
  await client.connect();
  await client.query("SET statement_timeout = '10s'");
  await client.query("SET lock_timeout = '8s'");
  return client;
}

async function beginRequest(
  client,
  userId,
  workspaceId,
  role = "case_diary_app",
) {
  assert.ok(["case_diary_app", "case_diary_service"].includes(role));
  await client.query("BEGIN");
  await client.query(`SET LOCAL ROLE ${role}`);
  if (userId !== undefined)
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
  if (workspaceId !== undefined)
    await client.query("SELECT set_config('app.workspace_id', $1, true)", [
      workspaceId,
    ]);
}

async function request(userId, workspaceId, callback, role = "case_diary_app") {
  const client = await connect();
  try {
    await beginRequest(client, userId, workspaceId, role);
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

async function makeUser(admin) {
  const id = randomUUID();
  await admin.query(
    "INSERT INTO app.users (id, auth_provider, auth_subject, email, display_name) VALUES ($1, $2, $5, $3, $4)",
    [id, "integration-test", `${id}@example.invalid`, `Test ${id}`, id],
  );
  return id;
}

async function fixture(t, kind = "advocate", expandQuotas = true) {
  const admin = await connect();
  t.after(() => admin.end());
  const owner = await makeUser(admin);
  const workspace = (
    await request(owner, randomUUID(), (client) =>
      client.query("SELECT app.create_workspace($1, $2) AS id", [
        `Test ${randomUUID()}`,
        kind,
      ]),
    )
  ).rows[0].id;
  if (expandQuotas) {
    await admin.query(
      "UPDATE app.workspace_entitlements SET active_case_limit = 100, member_limit = 100 WHERE workspace_id = $1",
      [workspace],
    );
  }
  return { admin, owner, workspace };
}

async function member(f, role, caseScope = "all") {
  const user = await makeUser(f.admin);
  await f.admin.query(
    "INSERT INTO app.workspace_memberships (workspace_id, user_id, role, case_scope) VALUES ($1, $2, $3, $4)",
    [f.workspace, user, role, caseScope],
  );
  return user;
}

async function makeCase(f, options = {}) {
  const result = await f.admin.query(
    "INSERT INTO app.cases (workspace_id, case_number, title, created_by, status) VALUES ($1, $2, $3, $4, $5) RETURNING *",
    [
      f.workspace,
      `CASE-${randomUUID()}`,
      options.title ?? "Original title",
      f.owner,
      options.status ?? "active",
    ],
  );
  return result.rows[0];
}

async function share(f, recipient, caseId, options = {}) {
  return (
    await f.admin.query(
      `INSERT INTO app.case_access_grants
      (workspace_id, case_id, grantee_workspace_id, grantee_user_id, granted_by, permission,
       can_download, created_at, expires_at, revoked_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [
        f.workspace,
        caseId,
        recipient.workspace,
        recipient.owner,
        f.owner,
        options.permission ?? "view",
        options.canDownload ?? false,
        options.createdAt ?? new Date(),
        options.expiresAt ?? null,
        options.revokedAt ?? null,
      ],
    )
  ).rows[0].id;
}

async function invite(f, user, options = {}) {
  const token = randomBytes(32);
  const email = (
    await f.admin.query("SELECT email FROM app.users WHERE id = $1", [user])
  ).rows[0].email;
  const result = await f.admin.query(
    `INSERT INTO app.invitations
    (workspace_id, email, role, case_scope, token_hash, invited_by, created_at, expires_at, revoked_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      f.workspace,
      email,
      options.role ?? "viewer",
      options.caseScope ?? "all",
      token,
      options.invitedBy ?? f.owner,
      options.createdAt ?? new Date(),
      options.expiresAt ?? new Date(Date.now() + 86400000),
      options.revokedAt ?? null,
    ],
  );
  return { id: result.rows[0].id, token };
}

async function denied(action, codes = ["42501"]) {
  await assert.rejects(action, (error) => {
    assert.ok(
      codes.includes(error.code),
      `Expected SQLSTATE ${codes.join("/")}; received ${error.code}: ${error.message}`,
    );
    return true;
  });
}

async function noRowsChanged(action) {
  try {
    assert.equal((await action()).rowCount, 0);
  } catch (error) {
    assert.equal(
      error.code,
      "42501",
      `Expected RLS denial or zero affected rows: ${error.message}`,
    );
  }
}

async function waitForBlockedBackend(observer, waitingPid, blockerPid) {
  const deadline = Date.now() + 3000;
  do {
    const result = await observer.query(
      "SELECT pg_blocking_pids($1) AS blockers",
      [waitingPid],
    );
    if (result.rows[0].blockers.includes(blockerPid)) return;
    await delay(20);
  } while (Date.now() < deadline);
  assert.fail(
    `Backend ${waitingPid} did not wait for blocker ${blockerPid} before the deadline.`,
  );
}

test("every application table forces RLS, runtime roles are unprivileged, and definers pin their search path", async (t) => {
  const admin = await connect();
  t.after(() => admin.end());
  const tables =
    await admin.query(`SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'app' AND c.relkind IN ('r', 'p')`);
  assert.ok(tables.rowCount > 30, "The full application schema must exist.");
  assert.deepEqual(
    tables.rows.filter(
      (row) => !row.relrowsecurity || !row.relforcerowsecurity,
    ),
    [],
  );
  const roles = await admin.query(
    `SELECT rolname, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls
    FROM pg_roles WHERE rolname = ANY($1::text[])`,
    [["case_diary_owner", "case_diary_app", "case_diary_service"]],
  );
  assert.equal(roles.rowCount, 3);
  for (const { rolname, ...flags } of roles.rows)
    assert.ok(
      Object.values(flags).every((value) => value === false),
      rolname,
    );
  const inheritance =
    await admin.query(`SELECT pg_has_role('case_diary_app', 'case_diary_owner', 'MEMBER') AS app_owner,
    pg_has_role('case_diary_app', 'case_diary_service', 'MEMBER') AS app_service,
    pg_has_role('case_diary_service', 'case_diary_owner', 'MEMBER') AS service_owner`);
  assert.deepEqual(inheritance.rows[0], {
    app_owner: false,
    app_service: false,
    service_owner: false,
  });
  const unsafeFunctions =
    await admin.query(`SELECT n.nspname, p.proname FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('app', 'private') AND p.prosecdef AND
      (NOT EXISTS (SELECT FROM unnest(coalesce(p.proconfig, ARRAY[]::text[])) setting WHERE setting LIKE 'search_path=%')
       OR EXISTS (SELECT FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) acl
                  WHERE acl.grantee = 0 AND acl.privilege_type = 'EXECUTE'))`);
  assert.deepEqual(unsafeFunctions.rows, []);
});

test("advocate onboarding creates an owner and explicit versioned free entitlement", async (t) => {
  for (const kind of ["advocate"]) {
    const f = await fixture(t, kind, false);
    const workspace = await f.admin.query(
      "SELECT kind FROM app.workspaces WHERE id = $1",
      [f.workspace],
    );
    assert.equal(workspace.rows[0].kind, kind);
    const owners = await f.admin.query(
      "SELECT user_id, role, case_scope, status FROM app.workspace_memberships WHERE workspace_id = $1",
      [f.workspace],
    );
    assert.deepEqual(owners.rows, [
      { user_id: f.owner, role: "owner", case_scope: "all", status: "active" },
    ]);
    const entitlement = await f.admin.query(
      `SELECT e.active_case_limit, e.member_limit, p.code, pv.version, pv.price_minor
      FROM app.workspace_entitlements e JOIN app.plan_versions pv ON pv.id = e.plan_version_id
      JOIN app.plans p ON p.id = pv.plan_id WHERE e.workspace_id = $1`,
      [f.workspace],
    );
    assert.equal(entitlement.rowCount, 1);
    assert.deepEqual(entitlement.rows[0], {
      active_case_limit: 1,
      member_limit: 1,
      code: `${kind}_free`,
      version: 1,
      price_minor: "0",
    });
    const again = await request(f.owner, f.workspace, (client) =>
      client.query("SELECT id FROM app.workspaces WHERE id = $1", [
        f.workspace,
      ]),
    );
    assert.equal(again.rowCount, 1);
  }
});

test("personal signup is unavailable and failed onboarding leaves no workspace", async (t) => {
  const admin = await connect();
  t.after(() => admin.end());
  const owner = await makeUser(admin);
  await denied(
    () =>
      request(owner, undefined, (client) =>
        client.query(
          "SELECT app.create_workspace('Retired signup', 'personal')",
        ),
      ),
    ["22023"],
  );
  assert.equal(
    (
      await admin.query("SELECT id FROM app.workspaces WHERE created_by=$1", [
        owner,
      ])
    ).rowCount,
    0,
  );
});

test("direct writes cannot create personal workspaces or change an advocate workspace kind", async (t) => {
  const f = await fixture(t);
  await denied(
    () =>
      f.admin.query(
        "INSERT INTO app.workspaces(name,kind,created_by) VALUES('Retired tenant','personal',$1)",
        [f.owner],
      ),
    ["23514"],
  );
  await denied(
    () =>
      f.admin.query("UPDATE app.workspaces SET kind='personal' WHERE id=$1", [
        f.workspace,
      ]),
    ["23514"],
  );
  assert.equal(
    (
      await f.admin.query("SELECT kind FROM app.workspaces WHERE id=$1", [
        f.workspace,
      ])
    ).rows[0].kind,
    "advocate",
  );
});

test("the runtime catalog contains advocate plans only and personal plans cannot be reactivated", async (t) => {
  const f = await fixture(t);
  for (const role of ["case_diary_app", "case_diary_service"]) {
    const plans = await request(
      f.owner,
      f.workspace,
      (client) => client.query("SELECT kind, active FROM app.plans"),
      role,
    );
    assert.equal(plans.rowCount, 5);
    assert.ok(
      plans.rows.every((plan) => plan.kind === "advocate" && plan.active),
    );
    const versions = await request(
      f.owner,
      f.workspace,
      (client) =>
        client.query(`SELECT v.plan_id,p.kind FROM app.plan_versions v
        JOIN app.plans p ON p.id=v.plan_id`),
      role,
    );
    assert.equal(
      new Set(versions.rows.map((version) => version.plan_id)).size,
      5,
    );
    assert.ok(versions.rows.every((version) => version.kind === "advocate"));
  }
  await denied(
    () =>
      f.admin.query(
        "UPDATE app.plans SET active=true WHERE code='personal_free'",
      ),
    ["23514"],
  );
  await denied(
    () =>
      f.admin.query(
        "INSERT INTO app.plans(code,kind,name) VALUES('retired_test','personal','Retired')",
      ),
    ["23514"],
  );
});

test("the current advocate catalog exposes monthly prices and staff-seat allowances", async (t) => {
  const f = await fixture(t);
  const current = await request(f.owner, f.workspace, (client) =>
    client.query(`
    SELECT DISTINCT ON (p.code) p.code,v.version,v.price_minor,v.member_limit,
      v.active_case_limit,v.bonus_case_limit
    FROM app.plans p JOIN app.plan_versions v ON v.plan_id=p.id
    WHERE p.active AND p.kind='advocate' ORDER BY p.code,v.version DESC`),
  );
  assert.deepEqual(current.rows, [
    {
      code: "advocate_free",
      version: 1,
      price_minor: "0",
      member_limit: 1,
      active_case_limit: 1,
      bonus_case_limit: 3,
    },
    {
      code: "advocate_max",
      version: 2,
      price_minor: "249900",
      member_limit: 10,
      active_case_limit: 2000,
      bonus_case_limit: null,
    },
    {
      code: "advocate_plus",
      version: 1,
      price_minor: "99900",
      member_limit: 3,
      active_case_limit: 150,
      bonus_case_limit: null,
    },
    {
      code: "advocate_pro",
      version: 2,
      price_minor: "149900",
      member_limit: 5,
      active_case_limit: 500,
      bonus_case_limit: null,
    },
    {
      code: "advocate_starter",
      version: 1,
      price_minor: "49900",
      member_limit: 1,
      active_case_limit: 30,
      bonus_case_limit: 50,
    },
  ]);
});

test("missing, partial, malformed, and unknown request contexts reveal no tenant cases", async (t) => {
  const f = await fixture(t);
  await makeCase(f);
  for (const [user, workspace] of [
    [undefined, undefined],
    [f.owner, undefined],
    [undefined, f.workspace],
    ["invalid-user", f.workspace],
    [f.owner, "invalid-workspace"],
    [randomUUID(), f.workspace],
    [f.owner, randomUUID()],
  ]) {
    const result = await request(user, workspace, (client) =>
      client.query("SELECT * FROM app.cases"),
    );
    assert.equal(result.rowCount, 0);
  }
});

test("an owner sees its own case and cannot read or mutate another workspace by guessed IDs", async (t) => {
  const own = await fixture(t);
  const other = await fixture(t);
  const ownCase = await makeCase(own);
  const otherCase = await makeCase(other);
  const result = await request(own.owner, own.workspace, (client) =>
    client.query("SELECT id FROM app.cases ORDER BY id"),
  );
  assert.deepEqual(result.rows, [{ id: ownCase.id }]);
  assert.equal(
    (
      await request(own.owner, other.workspace, (client) =>
        client.query("SELECT * FROM app.cases WHERE id = $1", [otherCase.id]),
      )
    ).rowCount,
    0,
  );
  await noRowsChanged(() =>
    request(own.owner, own.workspace, (client) =>
      client.query(
        "UPDATE app.cases SET title = $1, version = version + 1 WHERE workspace_id = $2 AND id = $3",
        ["Intrusion", other.workspace, otherCase.id],
      ),
    ),
  );
  assert.equal(
    (
      await other.admin.query(
        "SELECT title FROM app.cases WHERE workspace_id = $1 AND id = $2",
        [other.workspace, otherCase.id],
      )
    ).rows[0].title,
    "Original title",
  );
});

test("composite foreign keys reject cross-workspace case children even for a trusted setup connection", async (t) => {
  const first = await fixture(t);
  const second = await fixture(t);
  const foreignCase = await makeCase(second);
  await denied(
    () =>
      first.admin.query(
        "INSERT INTO app.case_notes (workspace_id, case_id, body, created_by) VALUES ($1, $2, $3, $4)",
        [first.workspace, foreignCase.id, "Wrong workspace", first.owner],
      ),
    ["23503"],
  );
  await denied(
    () =>
      first.admin.query(
        "INSERT INTO app.documents (workspace_id, case_id, title, created_by) VALUES ($1, $2, $3, $4)",
        [first.workspace, foreignCase.id, "Wrong workspace", first.owner],
      ),
    ["23503"],
  );
  const foreignParty = (
    await second.admin.query(
      "INSERT INTO app.parties (workspace_id, display_name, created_by) VALUES ($1, $2, $3) RETURNING id",
      [second.workspace, "Foreign party", second.owner],
    )
  ).rows[0].id;
  await denied(
    () =>
      first.admin.query(
        "INSERT INTO app.party_contacts (workspace_id, party_id, kind, value) VALUES ($1, $2, $3, $4)",
        [first.workspace, foreignParty, "phone", "5550100"],
      ),
    ["23503"],
  );
});

test("viewer can read but cannot insert, edit, or delete casework", async (t) => {
  const f = await fixture(t);
  const viewer = await member(f, "viewer");
  const record = await makeCase(f);
  assert.equal(
    (
      await request(viewer, f.workspace, (client) =>
        client.query("SELECT id FROM app.cases WHERE id = $1", [record.id]),
      )
    ).rowCount,
    1,
  );
  await denied(() =>
    request(viewer, f.workspace, (client) =>
      client.query(
        "INSERT INTO app.cases (workspace_id, case_number, created_by) VALUES ($1, $2, $3)",
        [f.workspace, "VIEWER-INSERT", viewer],
      ),
    ),
  );
  await noRowsChanged(() =>
    request(viewer, f.workspace, (client) =>
      client.query(
        "UPDATE app.cases SET title = $1, version = version + 1 WHERE workspace_id = $2 AND id = $3",
        ["Viewer edit", f.workspace, record.id],
      ),
    ),
  );
  await noRowsChanged(() =>
    request(viewer, f.workspace, (client) =>
      client.query(
        "DELETE FROM app.cases WHERE workspace_id = $1 AND id = $2",
        [f.workspace, record.id],
      ),
    ),
  );
});

test("assigned-only members see only assignments and a read assignment cannot grant edit access", async (t) => {
  const f = await fixture(t);
  const assistant = await member(f, "assistant", "assigned");
  const assigned = await makeCase(f);
  await makeCase(f);
  await f.admin.query(
    "INSERT INTO app.case_assignments (workspace_id, case_id, user_id, access_level, assigned_by) VALUES ($1, $2, $3, $4, $5)",
    [f.workspace, assigned.id, assistant, "read", f.owner],
  );
  const visible = await request(assistant, f.workspace, (client) =>
    client.query("SELECT id FROM app.cases"),
  );
  assert.deepEqual(visible.rows, [{ id: assigned.id }]);
  await noRowsChanged(() =>
    request(assistant, f.workspace, (client) =>
      client.query(
        "UPDATE app.cases SET title = $1, version = version + 1 WHERE workspace_id = $2 AND id = $3",
        ["Disallowed edit", f.workspace, assigned.id],
      ),
    ),
  );
});

test("external view grants are read-only and expire or revoke without exposing unrelated cases", async (t) => {
  const owner = await fixture(t);
  const recipient = await fixture(t);
  const shared = await makeCase(owner);
  await makeCase(owner);
  const grant = await share(owner, recipient, shared.id);
  assert.deepEqual(
    (
      await request(recipient.owner, recipient.workspace, (client) =>
        client.query("SELECT id FROM app.cases"),
      )
    ).rows,
    [{ id: shared.id }],
  );
  await noRowsChanged(() =>
    request(recipient.owner, recipient.workspace, (client) =>
      client.query(
        "UPDATE app.cases SET title = $1, version = version + 1 WHERE workspace_id = $2 AND id = $3",
        ["External edit", owner.workspace, shared.id],
      ),
    ),
  );
  await owner.admin.query(
    "UPDATE app.case_access_grants SET revoked_at = now() WHERE workspace_id = $1 AND id = $2",
    [owner.workspace, grant],
  );
  assert.equal(
    (
      await request(recipient.owner, recipient.workspace, (client) =>
        client.query("SELECT id FROM app.cases"),
      )
    ).rowCount,
    0,
  );
  await share(owner, recipient, shared.id, {
    createdAt: new Date(Date.now() - 172800000),
    expiresAt: new Date(Date.now() - 86400000),
  });
  assert.equal(
    (
      await request(recipient.owner, recipient.workspace, (client) =>
        client.query("SELECT id FROM app.cases"),
      )
    ).rowCount,
    0,
  );
});

test("external access exposes shared notes but never private notes or party contacts", async (t) => {
  const owner = await fixture(t);
  const recipient = await fixture(t);
  const record = await makeCase(owner);
  await share(owner, recipient, record.id);
  await owner.admin.query(
    `INSERT INTO app.case_notes (workspace_id, case_id, body, visibility, created_by)
    VALUES ($1, $2, 'Internal strategy', 'internal', $3), ($1, $2, 'Shared update', 'shared', $3)`,
    [owner.workspace, record.id, owner.owner],
  );
  const party = (
    await owner.admin.query(
      "INSERT INTO app.parties (workspace_id, display_name, created_by) VALUES ($1, $2, $3) RETURNING id",
      [owner.workspace, "Party", owner.owner],
    )
  ).rows[0].id;
  await owner.admin.query(
    "INSERT INTO app.case_parties (workspace_id, case_id, party_id, role, name_snapshot) VALUES ($1, $2, $3, $4, $5)",
    [owner.workspace, record.id, party, "client", "Party"],
  );
  await owner.admin.query(
    "INSERT INTO app.party_contacts (workspace_id, party_id, kind, value) VALUES ($1, $2, $3, $4)",
    [owner.workspace, party, "email", "private@example.invalid"],
  );
  const visible = await request(
    recipient.owner,
    recipient.workspace,
    async (client) => ({
      notes: (await client.query("SELECT body FROM app.case_notes")).rows,
      contacts: (await client.query("SELECT * FROM app.party_contacts")).rows,
      parties: (
        await client.query("SELECT name_snapshot FROM app.case_parties")
      ).rows,
    }),
  );
  assert.deepEqual(visible.notes, [{ body: "Shared update" }]);
  assert.deepEqual(visible.contacts, []);
  assert.deepEqual(visible.parties, [{ name_snapshot: "Party" }]);
  assert.equal(
    (
      await request(owner.owner, owner.workspace, (client) =>
        client.query("SELECT * FROM app.case_notes WHERE case_id = $1", [
          record.id,
        ]),
      )
    ).rowCount,
    2,
  );
});

test("shared file object keys require download permission, shared classification, and a clean scan", async (t) => {
  const owner = await fixture(t);
  const recipient = await fixture(t);
  const record = await makeCase(owner);
  const grant = await share(owner, recipient, record.id);
  for (const visibility of ["internal", "shared"]) {
    const document = (
      await owner.admin.query(
        "INSERT INTO app.documents (workspace_id, case_id, title, visibility, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [
          owner.workspace,
          record.id,
          `${visibility} document`,
          visibility,
          owner.owner,
        ],
      )
    ).rows[0].id;
    for (const [index, scanStatus] of [
      "pending",
      "clean",
      "rejected",
    ].entries()) {
      await owner.admin.query(
        `INSERT INTO app.document_versions
        (workspace_id, document_id, version_number, object_key, size_bytes, mime, sha256, scan_status, uploaded_by)
        VALUES ($1, $2, $3, $4, 100, 'application/pdf', $5, $6, $7)`,
        [
          owner.workspace,
          document,
          index + 1,
          `test/${randomUUID()}/${visibility}/${scanStatus}`,
          Buffer.alloc(32, index + 1),
          scanStatus,
          owner.owner,
        ],
      );
    }
  }
  assert.equal(
    (
      await request(recipient.owner, recipient.workspace, (client) =>
        client.query("SELECT object_key FROM app.document_versions"),
      )
    ).rowCount,
    0,
  );
  await owner.admin.query(
    "UPDATE app.case_access_grants SET can_download = true WHERE workspace_id = $1 AND id = $2",
    [owner.workspace, grant],
  );
  const downloadable = await request(
    recipient.owner,
    recipient.workspace,
    (client) =>
      client.query("SELECT object_key, scan_status FROM app.document_versions"),
  );
  assert.equal(downloadable.rowCount, 1);
  assert.equal(downloadable.rows[0].scan_status, "clean");
  assert.match(downloadable.rows[0].object_key, /\/shared\/clean$/);
  await owner.admin.query(
    "UPDATE app.case_access_grants SET revoked_at = now() WHERE workspace_id = $1 AND id = $2",
    [owner.workspace, grant],
  );
  assert.equal(
    (
      await request(recipient.owner, recipient.workspace, (client) =>
        client.query("SELECT object_key FROM app.document_versions"),
      )
    ).rowCount,
    0,
  );
});

test("ordinary users cannot forge identity verification, advocate verification, or bonus eligibility", async (t) => {
  const f = await fixture(t);
  await f.admin.query(
    "INSERT INTO app.advocate_profiles (user_id) VALUES ($1)",
    [f.owner],
  );
  for (const sql of [
    "UPDATE app.users SET email_verified_at = now() WHERE id = $1",
    "UPDATE app.advocate_profiles SET verification = 'verified' WHERE user_id = $1",
    "UPDATE app.advocate_profiles SET bonus_eligible = true WHERE user_id = $1",
  ])
    await denied(() =>
      request(f.owner, f.workspace, (client) => client.query(sql, [f.owner])),
    );
  assert.deepEqual(
    (
      await f.admin.query(
        "SELECT verification, bonus_eligible FROM app.advocate_profiles WHERE user_id = $1",
        [f.owner],
      )
    ).rows,
    [{ verification: "incomplete", bonus_eligible: false }],
  );
});

test("tenant ownership and record creators cannot be reassigned through normal application DML", async (t) => {
  const f = await fixture(t);
  const other = await fixture(t);
  const record = await makeCase(f);
  for (const [column, value] of [
    ["workspace_id", other.workspace],
    ["created_by", other.owner],
    ["id", randomUUID()],
  ]) {
    await denied(() =>
      request(f.owner, f.workspace, (client) =>
        client.query(
          `UPDATE app.cases SET ${column} = $1, version = version + 1 WHERE workspace_id = $2 AND id = $3`,
          [value, f.workspace, record.id],
        ),
      ),
    );
  }
});

test("administrators cannot self-promote or promote another member to owner or admin", async (t) => {
  const f = await fixture(t);
  const administrator = await member(f, "admin");
  const viewer = await member(f, "viewer");
  for (const [user, role] of [
    [administrator, "owner"],
    [viewer, "owner"],
    [viewer, "admin"],
  ]) {
    await denied(
      () =>
        request(administrator, f.workspace, (client) =>
          client.query(
            "UPDATE app.workspace_memberships SET role = $1 WHERE workspace_id = $2 AND user_id = $3",
            [role, f.workspace, user],
          ),
        ),
      ["42501", "23514"],
    );
  }
  const unchanged = await f.admin.query(
    "SELECT role FROM app.workspace_memberships WHERE workspace_id = $1 AND user_id = $2",
    [f.workspace, administrator],
  );
  assert.equal(unchanged.rows[0].role, "admin");
});

test("last-owner protection rejects a transaction at commit but permits an atomic owner transfer", async (t) => {
  const f = await fixture(t);
  const successor = await member(f, "admin");
  const client = await connect();
  t.after(() => client.end());
  await beginRequest(client, f.owner, f.workspace);
  await client.query(
    "UPDATE app.workspace_memberships SET role = 'admin' WHERE workspace_id = $1 AND user_id = $2",
    [f.workspace, f.owner],
  );
  await denied(() => client.query("COMMIT"), ["23514"]);
  await client.query("ROLLBACK");
  await request(f.owner, f.workspace, async (client) => {
    await client.query(
      "UPDATE app.workspace_memberships SET role = 'owner' WHERE workspace_id = $1 AND user_id = $2",
      [f.workspace, successor],
    );
    await client.query(
      "UPDATE app.workspace_memberships SET role = 'admin' WHERE workspace_id = $1 AND user_id = $2",
      [f.workspace, f.owner],
    );
  });
  assert.deepEqual(
    (
      await f.admin.query(
        "SELECT user_id FROM app.workspace_memberships WHERE workspace_id = $1 AND role = 'owner' AND status = 'active'",
        [f.workspace],
      )
    ).rows,
    [{ user_id: successor }],
  );
});

test("optimistic concurrency permits one of two simultaneous updates and reports a stale version as 40001", async (t) => {
  const f = await fixture(t);
  const record = await makeCase(f);
  const first = await connect();
  const second = await connect();
  t.after(async () => {
    await first.end();
    await second.end();
  });
  await beginRequest(first, f.owner, f.workspace);
  await beginRequest(second, f.owner, f.workspace);
  const update = (client, title) =>
    client.query("SELECT * FROM app.update_case($1, $2, $3, $4::jsonb)", [
      f.workspace,
      record.id,
      record.version,
      JSON.stringify({ title }),
    ]);
  await update(first, "First writer");
  const competing = update(second, "Second writer").then(
    (result) => ({ result }),
    (error) => ({ error }),
  );
  await first.query("COMMIT");
  const outcome = await competing;
  assert.equal(
    outcome.error?.code,
    "40001",
    outcome.error?.message ??
      "The stale concurrent update unexpectedly succeeded.",
  );
  await second.query("ROLLBACK");
  const saved = (
    await f.admin.query(
      "SELECT title, version FROM app.cases WHERE workspace_id = $1 AND id = $2",
      [f.workspace, record.id],
    )
  ).rows[0];
  assert.deepEqual(saved, { title: "First writer", version: "2" });
});

test("transaction-local identity and workspace context reset after rollback before pooled connection reuse", async (t) => {
  const f = await fixture(t);
  const record = await makeCase(f);
  const client = await connect();
  t.after(() => client.end());
  await beginRequest(client, f.owner, f.workspace);
  assert.equal(
    (await client.query("SELECT id FROM app.cases WHERE id = $1", [record.id]))
      .rowCount,
    1,
  );
  await client.query("ROLLBACK");
  await beginRequest(client, undefined, undefined);
  assert.deepEqual(
    (
      await client.query(
        "SELECT private.actor_id() AS actor, private.workspace_id() AS workspace",
      )
    ).rows,
    [{ actor: null, workspace: null }],
  );
  assert.equal((await client.query("SELECT * FROM app.cases")).rowCount, 0);
  await client.query("COMMIT");
});

test("normal users cannot change purchased plans or effective quotas while the service can set quotas", async (t) => {
  const f = await fixture(t);
  const entitlement = (
    await f.admin.query(
      "SELECT * FROM app.workspace_entitlements WHERE workspace_id = $1",
      [f.workspace],
    )
  ).rows[0];
  for (const sql of [
    "UPDATE app.workspace_entitlements SET active_case_limit = 9999 WHERE workspace_id = $1",
    "UPDATE app.workspace_entitlements SET member_limit = 9999 WHERE workspace_id = $1",
    "DELETE FROM app.workspace_entitlements WHERE workspace_id = $1",
  ])
    await denied(() =>
      request(f.owner, f.workspace, (client) =>
        client.query(sql, [f.workspace]),
      ),
    );
  await denied(() =>
    request(f.owner, f.workspace, (client) =>
      client.query(
        "UPDATE app.plan_versions SET active_case_limit = 9999 WHERE id = $1",
        [entitlement.plan_version_id],
      ),
    ),
  );
  await request(
    f.owner,
    f.workspace,
    (client) =>
      client.query(
        "UPDATE app.workspace_entitlements SET active_case_limit = 8, member_limit = 4 WHERE workspace_id = $1",
        [f.workspace],
      ),
    "case_diary_service",
  );
  assert.deepEqual(
    (
      await f.admin.query(
        "SELECT active_case_limit, member_limit FROM app.workspace_entitlements WHERE workspace_id = $1",
        [f.workspace],
      )
    ).rows,
    [{ active_case_limit: 8, member_limit: 4 }],
  );
});

test("two concurrent case creates competing for the final quota slot cannot both commit", async (t) => {
  const f = await fixture(t, "advocate", false);
  const first = await connect();
  const second = await connect();
  t.after(async () => {
    await first.end();
    await second.end();
  });
  await beginRequest(first, f.owner, f.workspace);
  await beginRequest(second, f.owner, f.workspace);
  const insert = (client) =>
    client.query(
      "INSERT INTO app.cases (workspace_id, case_number, created_by) VALUES ($1, $2, $3) RETURNING id",
      [f.workspace, `RACE-${randomUUID()}`, f.owner],
    );
  await insert(first);
  const competing = insert(second).then(
    (result) => ({ result }),
    (error) => ({ error }),
  );
  await first.query("COMMIT");
  const outcome = await competing;
  assert.equal(
    outcome.error?.code,
    "23514",
    outcome.error?.message ?? "Both requests consumed the last case slot.",
  );
  await second.query("ROLLBACK");
  assert.equal(
    (
      await f.admin.query(
        "SELECT * FROM app.cases WHERE workspace_id = $1 AND status IN ('active', 'pending') AND deleted_at IS NULL",
        [f.workspace],
      )
    ).rowCount,
    1,
  );
});

test("case quota counts pending cases, excludes closed cases, and preserves edits after a downgrade", async (t) => {
  const f = await fixture(t);
  const pending = await makeCase(f, { status: "pending" });
  const closed = await makeCase(f, { status: "closed" });
  await request(
    f.owner,
    f.workspace,
    (client) =>
      client.query(
        "UPDATE app.workspace_entitlements SET active_case_limit = 1 WHERE workspace_id = $1",
        [f.workspace],
      ),
    "case_diary_service",
  );
  await denied(
    () =>
      request(f.owner, f.workspace, (client) =>
        client.query(
          "INSERT INTO app.cases (workspace_id, case_number, created_by, status) VALUES ($1, $2, $3, 'active')",
          [f.workspace, `OVER-${randomUUID()}`, f.owner],
        ),
      ),
    ["23514"],
  );
  await denied(
    () =>
      request(f.owner, f.workspace, (client) =>
        client.query("SELECT * FROM app.update_case($1, $2, $3, $4::jsonb)", [
          f.workspace,
          closed.id,
          closed.version,
          JSON.stringify({ status: "active" }),
        ]),
      ),
    ["23514"],
  );
  await request(
    f.owner,
    f.workspace,
    (client) =>
      client.query(
        "UPDATE app.workspace_entitlements SET active_case_limit = 0 WHERE workspace_id = $1",
        [f.workspace],
      ),
    "case_diary_service",
  );
  const updated = await request(f.owner, f.workspace, (client) =>
    client.query("SELECT * FROM app.update_case($1, $2, $3, $4::jsonb)", [
      f.workspace,
      pending.id,
      pending.version,
      JSON.stringify({ title: "Allowed after downgrade" }),
    ]),
  );
  assert.equal(updated.rows[0].title, "Allowed after downgrade");
});

test("two concurrent invitation acceptances cannot consume the same final seat", async (t) => {
  const f = await fixture(t);
  await f.admin.query(
    "UPDATE app.workspace_entitlements SET member_limit = 2 WHERE workspace_id = $1",
    [f.workspace],
  );
  const users = [await makeUser(f.admin), await makeUser(f.admin)];
  await f.admin.query(
    "UPDATE app.users SET email_verified_at = now() WHERE id = ANY($1::uuid[])",
    [users],
  );
  const invitations = [await invite(f, users[0]), await invite(f, users[1])];
  const first = await connect();
  const second = await connect();
  t.after(async () => {
    await first.end();
    await second.end();
  });
  await beginRequest(first, users[0], f.workspace);
  await beginRequest(second, users[1], f.workspace);
  const accept = (client, invitation) =>
    client.query("SELECT app.accept_invitation($1)", [invitation.token]);
  await accept(first, invitations[0]);
  const competing = accept(second, invitations[1]).then(
    (result) => ({ result }),
    (error) => ({ error }),
  );
  await first.query("COMMIT");
  const outcome = await competing;
  assert.equal(
    outcome.error?.code,
    "23514",
    outcome.error?.message ?? "Both requests consumed the final member seat.",
  );
  await second.query("ROLLBACK");
  assert.equal(
    (
      await f.admin.query(
        "SELECT * FROM app.workspace_memberships WHERE workspace_id = $1 AND status = 'active'",
        [f.workspace],
      )
    ).rowCount,
    2,
  );
});

test("case updates append audit and outbox records atomically and normal users cannot forge or alter audit history", async (t) => {
  const f = await fixture(t);
  const record = await makeCase(f);
  const beforeAudit = Number(
    (
      await f.admin.query(
        "SELECT count(*) FROM app.audit_events WHERE workspace_id = $1",
        [f.workspace],
      )
    ).rows[0].count,
  );
  const beforeOutbox = Number(
    (
      await f.admin.query(
        "SELECT count(*) FROM app.outbox_events WHERE workspace_id = $1",
        [f.workspace],
      )
    ).rows[0].count,
  );
  await request(f.owner, f.workspace, (client) =>
    client.query("SELECT * FROM app.update_case($1, $2, $3, $4::jsonb)", [
      f.workspace,
      record.id,
      record.version,
      JSON.stringify({ title: "Audited edit" }),
    ]),
  );
  const audits = await f.admin.query(
    "SELECT * FROM app.audit_events WHERE workspace_id = $1",
    [f.workspace],
  );
  assert.ok(audits.rowCount > beforeAudit);
  assert.ok(
    audits.rows.some(
      (row) => row.actor_id === f.owner && row.entity_id === record.id,
    ),
  );
  assert.ok(
    Number(
      (
        await f.admin.query(
          "SELECT count(*) FROM app.outbox_events WHERE workspace_id = $1",
          [f.workspace],
        )
      ).rows[0].count,
    ) > beforeOutbox,
  );
  await denied(() =>
    request(f.owner, f.workspace, (client) =>
      client.query(
        "INSERT INTO app.audit_events (workspace_id, actor_id, action, entity_table, entity_id) VALUES ($1, $2, 'forged', 'cases', $3)",
        [f.workspace, f.owner, record.id],
      ),
    ),
  );
  await denied(() =>
    request(f.owner, f.workspace, (client) =>
      client.query(
        "UPDATE app.audit_events SET action = 'forged' WHERE workspace_id = $1",
        [f.workspace],
      ),
    ),
  );
  await denied(() =>
    request(f.owner, f.workspace, (client) =>
      client.query("DELETE FROM app.audit_events WHERE workspace_id = $1", [
        f.workspace,
      ]),
    ),
  );
  const client = await connect();
  t.after(() => client.end());
  const auditCount = Number(
    (
      await f.admin.query(
        "SELECT count(*) FROM app.audit_events WHERE workspace_id = $1",
        [f.workspace],
      )
    ).rows[0].count,
  );
  const outboxCount = Number(
    (
      await f.admin.query(
        "SELECT count(*) FROM app.outbox_events WHERE workspace_id = $1",
        [f.workspace],
      )
    ).rows[0].count,
  );
  await beginRequest(client, f.owner, f.workspace);
  await client.query("SELECT * FROM app.update_case($1, $2, 2, $3::jsonb)", [
    f.workspace,
    record.id,
    JSON.stringify({ title: "Rolled back edit" }),
  ]);
  await client.query("ROLLBACK");
  assert.equal(
    Number(
      (
        await f.admin.query(
          "SELECT count(*) FROM app.audit_events WHERE workspace_id = $1",
          [f.workspace],
        )
      ).rows[0].count,
    ),
    auditCount,
  );
  assert.equal(
    Number(
      (
        await f.admin.query(
          "SELECT count(*) FROM app.outbox_events WHERE workspace_id = $1",
          [f.workspace],
        )
      ).rows[0].count,
    ),
    outboxCount,
  );
  assert.equal(
    (
      await f.admin.query(
        "SELECT title FROM app.cases WHERE workspace_id = $1 AND id = $2",
        [f.workspace, record.id],
      )
    ).rows[0].title,
    "Audited edit",
  );
});

test("verified payment inbox rejects a duplicate provider event even when replayed into another tenant", async (t) => {
  const first = await fixture(t);
  const second = await fixture(t);
  const providerEvent = randomUUID();
  const insert = (f) =>
    request(
      f.owner,
      f.workspace,
      (client) =>
        client.query(
          "INSERT INTO app.payment_events (workspace_id, provider, provider_event_id, event_type) VALUES ($1, $2, $3, $4)",
          [
            f.workspace,
            "integration-provider",
            providerEvent,
            "payment.completed",
          ],
        ),
      "case_diary_service",
    );
  await insert(first);
  await denied(() => insert(second), ["23505"]);
  await denied(() =>
    request(first.owner, first.workspace, (client) =>
      client.query(
        "INSERT INTO app.payment_events (workspace_id, provider, provider_event_id, event_type) VALUES ($1, $2, $3, $4)",
        [
          first.workspace,
          "integration-provider",
          randomUUID(),
          "payment.completed",
        ],
      ),
    ),
  );
  assert.equal(
    (
      await first.admin.query(
        "SELECT * FROM app.payment_events WHERE provider = $1 AND provider_event_id = $2",
        ["integration-provider", providerEvent],
      )
    ).rowCount,
    1,
  );
});

test("file version metadata stays immutable after upload while the service can record a scan result", async (t) => {
  const f = await fixture(t);
  const record = await makeCase(f);
  const document = (
    await f.admin.query(
      "INSERT INTO app.documents (workspace_id, case_id, title, created_by) VALUES ($1, $2, $3, $4) RETURNING id",
      [f.workspace, record.id, "Evidence", f.owner],
    )
  ).rows[0].id;
  const objectKey = `test/${randomUUID()}`;
  const version = (
    await request(
      f.owner,
      f.workspace,
      (client) =>
        client.query(
          `INSERT INTO app.document_versions
    (workspace_id, document_id, version_number, object_key, size_bytes, mime, sha256, uploaded_by)
    VALUES ($1, $2, 1, $3, 128, 'application/pdf', $4, $5) RETURNING id`,
          [f.workspace, document, objectKey, Buffer.alloc(32, 1), f.owner],
        ),
      "case_diary_service",
    )
  ).rows[0].id;
  await denied(() =>
    request(f.owner, f.workspace, (client) =>
      client.query(
        "UPDATE app.document_versions SET scan_status = 'clean' WHERE workspace_id = $1 AND id = $2",
        [f.workspace, version],
      ),
    ),
  );
  await request(
    f.owner,
    f.workspace,
    (client) =>
      client.query(
        "UPDATE app.document_versions SET scan_status = 'clean' WHERE workspace_id = $1 AND id = $2",
        [f.workspace, version],
      ),
    "case_diary_service",
  );
  await denied(
    () =>
      request(
        f.owner,
        f.workspace,
        (client) =>
          client.query(
            "UPDATE app.document_versions SET object_key = $1 WHERE workspace_id = $2 AND id = $3",
            [`test/${randomUUID()}`, f.workspace, version],
          ),
        "case_diary_service",
      ),
    ["42501", "23514"],
  );
  const saved = (
    await f.admin.query(
      "SELECT object_key, scan_status FROM app.document_versions WHERE workspace_id = $1 AND id = $2",
      [f.workspace, version],
    )
  ).rows[0];
  assert.deepEqual(saved, { object_key: objectKey, scan_status: "clean" });
});

test("active legal holds prevent destructive writes even through trusted administrative access", async (t) => {
  const f = await fixture(t);
  const record = await makeCase(f);
  await f.admin.query(
    "INSERT INTO app.legal_holds (workspace_id, case_id, reason, placed_by) VALUES ($1, $2, $3, $4)",
    [f.workspace, record.id, "Pending review", f.owner],
  );
  await denied(
    () =>
      request(f.owner, f.workspace, (client) =>
        client.query(
          "UPDATE app.cases SET deleted_at = now(), version = version + 1 WHERE workspace_id = $1 AND id = $2",
          [f.workspace, record.id],
        ),
      ),
    ["23514", "42501"],
  );
  await denied(
    () =>
      request(
        f.owner,
        f.workspace,
        (client) =>
          client.query(
            "DELETE FROM app.cases WHERE workspace_id = $1 AND id = $2",
            [f.workspace, record.id],
          ),
        "case_diary_service",
      ),
    ["42501"],
  );
  await denied(
    () =>
      f.admin.query(
        "DELETE FROM app.cases WHERE workspace_id = $1 AND id = $2",
        [f.workspace, record.id],
      ),
    ["23514"],
  );
  await denied(
    () =>
      f.admin.query(
        "UPDATE app.cases SET deleted_at = now(), version = version + 1 WHERE workspace_id = $1 AND id = $2",
        [f.workspace, record.id],
      ),
    ["23514"],
  );
  assert.equal(
    (
      await f.admin.query(
        "SELECT deleted_at FROM app.cases WHERE workspace_id = $1 AND id = $2",
        [f.workspace, record.id],
      )
    ).rows[0].deleted_at,
    null,
  );
});

test("application INSERT RETURNING supports Bangla case, party, and document values for an assigned writer", async (t) => {
  const f = await fixture(t);
  const writer = await member(f, "assistant", "assigned");
  const hidden = await makeCase(f);
  const saved = await request(writer, f.workspace, async (client) => {
    const record = (
      await client.query(
        `INSERT INTO app.cases (workspace_id, case_number, title, created_by)
      VALUES ($1, 'মোকদ্দমা-১২৩/২০২৬', 'জমির মালিকানা সংক্রান্ত মামলা', $2) RETURNING id, title`,
        [f.workspace, writer],
      )
    ).rows[0];
    const party = (
      await client.query(
        `INSERT INTO app.parties (workspace_id, display_name, created_by)
      VALUES ($1, 'মোঃ রহিম উদ্দিন', $2) RETURNING id, display_name`,
        [f.workspace, writer],
      )
    ).rows[0];
    const document = (
      await client.query(
        `INSERT INTO app.documents (workspace_id, case_id, title, created_by)
      VALUES ($1, $2, 'দলিলের অনুলিপি', $3) RETURNING id, title`,
        [f.workspace, record.id, writer],
      )
    ).rows[0];
    return { record, party, document };
  });
  assert.equal(saved.record.title, "জমির মালিকানা সংক্রান্ত মামলা");
  assert.equal(saved.party.display_name, "মোঃ রহিম উদ্দিন");
  assert.equal(saved.document.title, "দলিলের অনুলিপি");
  const visible = await request(writer, f.workspace, (client) =>
    client.query("SELECT id FROM app.cases"),
  );
  assert.deepEqual(visible.rows, [{ id: saved.record.id }]);
  assert.notEqual(saved.record.id, hidden.id);
});

test("court translations preserve Bangla and hearing times retain their explicit timezone", async (t) => {
  const f = await fixture(t);
  const record = await makeCase(f);
  const court = (
    await f.admin.query(
      "INSERT INTO app.courts (code, district) VALUES ($1, $2) RETURNING id",
      [`TEST-${randomUUID()}`, "ঢাকা"],
    )
  ).rows[0].id;
  await f.admin.query(
    "INSERT INTO app.court_translations (court_id, locale, name) VALUES ($1, $2, $3)",
    [court, "bn", "জেলা ও দায়রা জজ আদালত"],
  );
  assert.deepEqual(
    (
      await request(f.owner, f.workspace, (client) =>
        client.query(
          "SELECT name FROM app.court_translations WHERE court_id = $1 AND locale = $2",
          [court, "bn"],
        ),
      )
    ).rows,
    [{ name: "জেলা ও দায়রা জজ আদালত" }],
  );
  const hearing = await request(f.owner, f.workspace, (client) =>
    client.query(
      `INSERT INTO app.hearings
    (workspace_id, case_id, hearing_date, hearing_time, timezone, created_by)
    VALUES ($1, $2, '2026-11-05', '10:30', 'Asia/Dhaka', $3)
    RETURNING hearing_date::text, hearing_time::text, timezone`,
      [f.workspace, record.id, f.owner],
    ),
  );
  assert.deepEqual(hearing.rows, [
    {
      hearing_date: "2026-11-05",
      hearing_time: "10:30:00",
      timezone: "Asia/Dhaka",
    },
  ]);
  await denied(
    () =>
      request(f.owner, f.workspace, (client) =>
        client.query(
          `INSERT INTO app.hearings
    (workspace_id, case_id, hearing_date, timezone, created_by) VALUES ($1, $2, '2026-11-05', 'Mars/Unknown', $3)`,
          [f.workspace, record.id, f.owner],
        ),
      ),
    ["23514"],
  );
});

test("invitation acceptance requires a matching verified identity and an unexpired unrevoked one-use token", async (t) => {
  const f = await fixture(t);
  const record = await makeCase(f);
  for (const state of ["unverified", "wrong-email", "expired", "revoked"]) {
    const recipient = await makeUser(f.admin);
    if (state !== "unverified")
      await f.admin.query(
        "UPDATE app.users SET email_verified_at = now() WHERE id = $1",
        [recipient],
      );
    const invitation = await invite(
      f,
      recipient,
      state === "expired"
        ? {
            createdAt: new Date(Date.now() - 172800000),
            expiresAt: new Date(Date.now() - 86400000),
          }
        : state === "revoked"
          ? { revokedAt: new Date() }
          : {},
    );
    if (state === "wrong-email")
      await f.admin.query("UPDATE app.users SET email = $1 WHERE id = $2", [
        `changed-${randomUUID()}@example.invalid`,
        recipient,
      ]);
    await denied(() =>
      request(recipient, f.workspace, (client) =>
        client.query("SELECT app.accept_invitation($1)", [invitation.token]),
      ),
    );
    assert.equal(
      (
        await f.admin.query(
          "SELECT * FROM app.workspace_memberships WHERE workspace_id = $1 AND user_id = $2",
          [f.workspace, recipient],
        )
      ).rowCount,
      0,
    );
  }
  const recipient = await makeUser(f.admin);
  await f.admin.query(
    "UPDATE app.users SET email_verified_at = now() WHERE id = $1",
    [recipient],
  );
  const invitation = await invite(f, recipient, {
    role: "client",
    caseScope: "assigned",
  });
  await f.admin.query(
    "INSERT INTO app.invitation_cases (workspace_id, invitation_id, case_id) VALUES ($1, $2, $3)",
    [f.workspace, invitation.id, record.id],
  );
  await denied(() =>
    request(recipient, f.workspace, (client) =>
      client.query("SELECT app.accept_invitation($1)", [randomBytes(32)]),
    ),
  );
  const accepted = await request(recipient, f.workspace, (client) =>
    client.query("SELECT app.accept_invitation($1) AS workspace", [
      invitation.token,
    ]),
  );
  assert.equal(accepted.rows[0].workspace, f.workspace);
  assert.deepEqual(
    (
      await request(recipient, f.workspace, (client) =>
        client.query("SELECT id FROM app.cases"),
      )
    ).rows,
    [{ id: record.id }],
  );
  assert.deepEqual(
    (
      await f.admin.query(
        "SELECT access_level FROM app.case_assignments WHERE workspace_id = $1 AND case_id = $2 AND user_id = $3",
        [f.workspace, record.id, recipient],
      )
    ).rows,
    [{ access_level: "read" }],
  );
  await denied(() =>
    request(recipient, f.workspace, (client) =>
      client.query("SELECT app.accept_invitation($1)", [invitation.token]),
    ),
  );
});

test("an administrator cannot invite another administrator or accept an invitation after its inviter loses authority", async (t) => {
  const f = await fixture(t);
  const administrator = await member(f, "admin");
  const recipient = await makeUser(f.admin);
  const email = (
    await f.admin.query("SELECT email FROM app.users WHERE id = $1", [
      recipient,
    ])
  ).rows[0].email;
  await denied(() =>
    request(administrator, f.workspace, (client) =>
      client.query(
        `INSERT INTO app.invitations
    (workspace_id, email, role, token_hash, expires_at, invited_by)
    VALUES ($1, $2, 'admin', $3, now() + interval '1 day', $4)`,
        [f.workspace, email, randomBytes(32), administrator],
      ),
    ),
  );
  await f.admin.query(
    "UPDATE app.users SET email_verified_at = now() WHERE id = $1",
    [recipient],
  );
  const invitation = await invite(f, recipient);
  await f.admin
    .query(
      "UPDATE app.invitations SET invited_by = $1 WHERE workspace_id = $2 AND id = $3",
      [administrator, f.workspace, invitation.id],
    )
    .then(
      () => assert.fail("Invitation creator must be immutable."),
      (error) => assert.equal(error.code, "23514"),
    );
  const byAdminToken = randomBytes(32);
  await request(administrator, f.workspace, (client) =>
    client.query(
      `INSERT INTO app.invitations
    (workspace_id, email, role, token_hash, expires_at, invited_by)
    VALUES ($1, $2, 'viewer', $3, now() + interval '1 day', $4)`,
      [f.workspace, `admin-${email}`, byAdminToken, administrator],
    ),
  );
  await f.admin.query("UPDATE app.users SET email = $1 WHERE id = $2", [
    `admin-${email}`,
    recipient,
  ]);
  await request(f.owner, f.workspace, (client) =>
    client.query(
      "UPDATE app.workspace_memberships SET role = 'viewer' WHERE workspace_id = $1 AND user_id = $2",
      [f.workspace, administrator],
    ),
  );
  await denied(() =>
    request(recipient, f.workspace, (client) =>
      client.query("SELECT app.accept_invitation($1)", [byAdminToken]),
    ),
  );
});

test("a disabled inviter cannot admit new members even while their membership remains active", async (t) => {
  const f = await fixture(t);
  const administrator = await member(f, "admin");
  const recipient = await makeUser(f.admin);
  await f.admin.query(
    "UPDATE app.users SET email_verified_at = now() WHERE id = $1",
    [recipient],
  );
  const invitation = await invite(f, recipient, { invitedBy: administrator });
  await request(
    f.owner,
    f.workspace,
    (client) =>
      client.query("UPDATE app.users SET status = 'disabled' WHERE id = $1", [
        administrator,
      ]),
    "case_diary_service",
  );
  await denied(() =>
    request(recipient, f.workspace, (client) =>
      client.query("SELECT app.accept_invitation($1)", [invitation.token]),
    ),
  );
  assert.equal(
    (
      await f.admin.query(
        "SELECT * FROM app.workspace_memberships WHERE workspace_id = $1 AND user_id = $2",
        [f.workspace, recipient],
      )
    ).rowCount,
    0,
  );
  assert.equal(
    (
      await f.admin.query(
        "SELECT accepted_at FROM app.invitations WHERE workspace_id = $1 AND id = $2",
        [f.workspace, invitation.id],
      )
    ).rows[0].accepted_at,
    null,
  );
});

test("ownership transfer RPC is atomic and rejects a non-owner or an outsider target", async (t) => {
  const f = await fixture(t);
  const administrator = await member(f, "admin");
  const outsider = await makeUser(f.admin);
  await denied(() =>
    request(administrator, f.workspace, (client) =>
      client.query("SELECT app.transfer_ownership($1, $2)", [
        f.workspace,
        administrator,
      ]),
    ),
  );
  await denied(
    () =>
      request(f.owner, f.workspace, (client) =>
        client.query("SELECT app.transfer_ownership($1, $2)", [
          f.workspace,
          outsider,
        ]),
      ),
    ["23514"],
  );
  await request(f.owner, f.workspace, (client) =>
    client.query("SELECT app.transfer_ownership($1, $2)", [
      f.workspace,
      administrator,
    ]),
  );
  const rows = (
    await f.admin.query(
      "SELECT user_id, role FROM app.workspace_memberships WHERE workspace_id = $1",
      [f.workspace],
    )
  ).rows;
  assert.equal(rows.find((row) => row.user_id === administrator).role, "owner");
  assert.equal(rows.find((row) => row.user_id === f.owner).role, "admin");
});

test("billing cannot attach a retired personal plan to an advocate workspace", async (t) => {
  const f = await fixture(t);
  const retiredPlan = (
    await f.admin.query(
      "SELECT v.id FROM app.plan_versions v JOIN app.plans p ON p.id=v.plan_id WHERE p.code='personal_free' AND v.version=1",
    )
  ).rows[0].id;
  await denied(
    () =>
      request(
        f.owner,
        f.workspace,
        (client) =>
          client.query(
            "UPDATE app.workspace_entitlements SET plan_version_id=$1 WHERE workspace_id=$2",
            [retiredPlan, f.workspace],
          ),
        "case_diary_service",
      ),
    ["23514"],
  );
  await denied(
    () =>
      request(
        f.owner,
        f.workspace,
        (client) =>
          client.query(
            "INSERT INTO app.subscriptions(workspace_id,plan_version_id,provider) VALUES($1,$2,'test')",
            [f.workspace, retiredPlan],
          ),
        "case_diary_service",
      ),
    ["23514"],
  );
});

for (const change of ["inviter demotion", "workspace suspension"]) {
  test(`invitation acceptance rechecks ${change} after waiting for the workspace lock`, async (t) => {
    const f = await fixture(t);
    const administrator = await member(f, "admin");
    const recipient = await makeUser(f.admin);
    await f.admin.query(
      "UPDATE app.users SET email_verified_at = now() WHERE id = $1",
      [recipient],
    );
    const invitation = await invite(f, recipient, { invitedBy: administrator });
    const blocker = await connect();
    const accepting = await connect();
    t.after(async () => {
      await blocker.end();
      await accepting.end();
    });
    const blockerPid = (await blocker.query("SELECT pg_backend_pid() AS pid"))
      .rows[0].pid;
    const acceptingPid = (
      await accepting.query("SELECT pg_backend_pid() AS pid")
    ).rows[0].pid;
    await blocker.query("BEGIN");
    if (change === "inviter demotion") {
      await blocker.query(
        "UPDATE app.workspace_memberships SET role = 'viewer' WHERE workspace_id = $1 AND user_id = $2",
        [f.workspace, administrator],
      );
    } else {
      await blocker.query(
        "UPDATE app.workspaces SET status = 'suspended' WHERE id = $1",
        [f.workspace],
      );
    }
    await beginRequest(accepting, recipient, f.workspace);
    const pendingAcceptance = accepting
      .query("SELECT app.accept_invitation($1)", [invitation.token])
      .then(
        (result) => ({ result }),
        (error) => ({ error }),
      );
    try {
      // Observe the actual lock wait so this reproduces the authorization race
      // instead of relying on request scheduling or an arbitrary sleep.
      await waitForBlockedBackend(f.admin, acceptingPid, blockerPid);
      await blocker.query("COMMIT");
      const outcome = await pendingAcceptance;
      assert.equal(
        outcome.error?.code,
        "42501",
        outcome.error?.message ??
          `Invitation acceptance succeeded after ${change}.`,
      );
    } finally {
      await blocker.query("ROLLBACK");
      await pendingAcceptance;
      await accepting.query("ROLLBACK");
    }
    assert.equal(
      (
        await f.admin.query(
          "SELECT * FROM app.workspace_memberships WHERE workspace_id = $1 AND user_id = $2",
          [f.workspace, recipient],
        )
      ).rowCount,
      0,
    );
    assert.equal(
      (
        await f.admin.query(
          "SELECT accepted_at FROM app.invitations WHERE workspace_id = $1 AND id = $2",
          [f.workspace, invitation.id],
        )
      ).rows[0].accepted_at,
      null,
    );
  });
}
