// Proves that visitors and other organisations cannot read or change private rows.
// Runs every migration in an in-memory Postgres; nothing touches the live database.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { postgis } from "@electric-sql/pglite-postgis";

const MIGRATIONS = new URL("../migrations/", import.meta.url);
const SQUARE =
  "ST_GeomFromText('POLYGON((36.68 -1.13,36.681 -1.13,36.681 -1.129,36.68 -1.129,36.68 -1.13))', 4326)";

/** What each role may read. Every other combination must return no rows. */
const READABLE_BY = {
  organisations: ["owner", "admin", "analyst", "viewer"],
  projects: ["owner", "admin", "analyst", "viewer"],
  parcels: ["owner", "admin", "analyst", "viewer"],
  memberships: ["owner", "admin", "analyst", "viewer"],
  site_pack_requests: ["owner", "admin", "analyst"],
  invitations: ["owner", "admin"],
  audit_events: ["owner", "admin"],
  subscriptions: ["owner"],
};
const TABLES = Object.keys(READABLE_BY);

const db = new PGlite({ extensions: { postgis } });
/** role name, "suspended", or "other" (owner of the second organisation) -> user id */
const users = {};
let ours;
let theirs;

/** Runs one statement as a signed-in user, or as an anonymous visitor when userId is null. */
function as(userId, sql, params) {
  return db.transaction(async (tx) => {
    const claims = userId ? JSON.stringify({ sub: userId }) : "";
    await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return tx.query(sql, params);
  });
}

async function addUser(key) {
  const { rows } = await db.query("insert into auth.users default values returning id");
  users[key] = rows[0].id;
}

async function createOrganisation(userId, name) {
  const { rows } = await as(userId, "select public.create_organisation($1) as id", [name]);
  return rows[0].id;
}

before(async () => {
  // The parts of Supabase that the migrations rely on, including its open default grants.
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema extensions;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid());
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
    $$;
    grant usage on schema public, extensions, auth to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    set search_path = public, extensions;
  `);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }

  for (const key of ["owner", "admin", "analyst", "viewer", "suspended", "other", "outsider"]) {
    await addUser(key);
  }
  ours = await createOrganisation(users.owner, "Our Homes");
  theirs = await createOrganisation(users.other, "Their Homes");
  for (const role of ["admin", "analyst", "viewer"]) {
    await db.query(
      "insert into memberships (organisation_id, user_id, role) values ($1, $2, $3)",
      [ours, users[role], role],
    );
  }
  await db.query(
    "insert into memberships (organisation_id, user_id, role, status) values ($1, $2, 'admin', 'suspended')",
    [ours, users.suspended],
  );
  for (const [index, organisation] of [ours, theirs].entries()) {
    const { rows } = await db.query(
      `insert into projects (organisation_id, name, slug, boundary_source, boundary_date)
       values ($1, 'Project', $2, 'Test', '2027-01-01') returning id`,
      [organisation, `project-${index}`],
    );
    await db.query(
      `insert into parcels (organisation_id, project_id, code, geom) values ($1, $2, 'A-1', ${SQUARE})`,
      [organisation, rows[0].id],
    );
    await db.query(
      `insert into site_pack_requests (parcel_id, full_name, email, organisation_id, project_id)
       values ('A-1', 'Test Person', 'test@example.com', $1, $2)`,
      [organisation, rows[0].id],
    );
    await db.query(
      `insert into invitations (organisation_id, email, role, token_hash)
       values ($1, 'new@example.com', 'viewer', $2)`,
      [organisation, String(index).repeat(64)],
    );
    await db.query(
      "insert into subscriptions (organisation_id, plan_id, status) values ($1, 'business', 'active')",
      [organisation],
    );
  }
  // An explorer lead belongs to no organisation.
  await db.query(
    "insert into site_pack_requests (parcel_id, full_name, email) values ('WL-01', 'Test Person', 'test@example.com')",
  );
});

test("every public table has RLS enabled", async () => {
  const { rows } = await db.query(`
    select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity
  `);
  assert.deepEqual(rows, []);
});

test("every table with an organisation_id is covered here", async () => {
  const { rows } = await db.query(`
    select table_name from information_schema.columns
    where table_schema = 'public' and column_name = 'organisation_id'
  `);
  const untested = rows.map((row) => row.table_name).filter((name) => !TABLES.includes(name));
  assert.deepEqual(untested, []);
});

for (const table of TABLES) {
  const key = table === "organisations" ? "id" : "organisation_id";

  for (const person of ["owner", "admin", "analyst", "viewer", "suspended", "other", "outsider"]) {
    test(`${table}: ${person} reads only what they may`, async () => {
      const { rows } = await as(users[person], `select ${key} as organisation from ${table}`);
      const seen = [...new Set(rows.map((row) => row.organisation))];
      const allowed = READABLE_BY[table].includes(person);
      assert.deepEqual(seen, person === "other" ? [theirs] : allowed ? [ours] : []);
    });
  }

  test(`${table}: visitors cannot read`, async () => {
    await assert.rejects(as(null, `select ${key} from ${table}`), /permission denied/);
  });

  for (const person of ["visitor", "other", "owner"]) {
    test(`${table}: ${person} cannot change rows directly`, async () => {
      const userId = person === "visitor" ? null : users[person];
      for (const sql of [
        `update ${table} set ${key} = ${key}`,
        `delete from ${table}`,
        `insert into ${table} (${key}) values ('${ours}')`,
      ]) {
        await assert.rejects(as(userId, sql), /permission denied/, sql);
      }
    });
  }
}

test("invitation token hashes are never readable", async () => {
  await assert.rejects(as(users.owner, "select token_hash from invitations"), /permission denied/);
});

test("plans: only published or subscribed ones are visible", async () => {
  const ids = async (person) =>
    (await as(users[person], "select id from plans")).rows.map((row) => row.id);
  assert.deepEqual(await ids("owner"), ["business"]);
  assert.deepEqual(await ids("outsider"), []);
  await assert.rejects(as(null, "select id from plans"), /permission denied/);
  await assert.rejects(as(users.owner, "update plans set name = 'x'"), /permission denied/);
});

test("create_organisation: visitors are refused and one person owns at most one", async () => {
  await assert.rejects(as(null, "select public.create_organisation('Nope')"), /permission denied/);
  await assert.rejects(createOrganisation(users.owner, "Second"), /already own/);
  await assert.rejects(createOrganisation(users.outsider, " x "), /check constraint/);
});

test("create_organisation: a registered name cannot take a client's slug", async () => {
  await addUser("squatter");
  const id = await createOrganisation(users.squatter, "Acme Homes");
  const { rows } = await db.query("select slug from organisations where id = $1", [id]);
  assert.match(rows[0].slug, /^acme-homes-[0-9a-f]{8}$/);
});

test("the audit log records who did what", async () => {
  const { rows } = await as(
    users.owner,
    "select action, actor_id from audit_events where action in ('organisations.insert', 'projects.insert')",
  );
  assert.deepEqual(
    rows.sort((a, b) => a.action.localeCompare(b.action)),
    [
      { action: "organisations.insert", actor_id: users.owner },
      { action: "projects.insert", actor_id: null },
    ],
  );
});

test("published sales maps still work for visitors", async () => {
  await db.exec("update projects set is_published = true where slug = 'project-0'");
  const { rows } = await as(null, "select get_sales_map('project-0') as map");
  assert.equal(rows[0].map.organisation, "Our Homes");
  await as(
    null,
    "select submit_sales_lead('project-0', 'A-1', 'Test Person', 'a@example.com', null, null, 'I agree')",
  );
  const leads = await as(users.owner, "select email from site_pack_requests");
  assert.equal(leads.rows.length, 2);
});
