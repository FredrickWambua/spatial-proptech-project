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
  const { rows } = await db.query(
    "insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id",
    [`${key}@example.com`],
  );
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
    create role service_role bypassrls;
    create schema extensions;
    create schema auth;
    create table auth.users (
      id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz
    );
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
    $$;
    grant usage on schema public, extensions, auth to anon, authenticated, service_role;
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
    await db.query("insert into memberships (organisation_id, user_id, role) values ($1, $2, $3)", [
      ours,
      users[role],
      role,
    ]);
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
        // Members may delete their own plots, which has its own test below.
        ...(table === "parcels" && person !== "visitor" ? [] : [`delete from ${table}`]),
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
  await db.query("update organisations set is_approved = true where id = $1", [ours]);
  const { rows } = await as(null, "select get_sales_map('project-0') as map");
  assert.equal(rows[0].map.organisation, "Our Homes");
  await as(
    null,
    "select submit_sales_lead('project-0', 'A-1', 'Test Person', 'a@example.com', null, null, 'I agree')",
  );
  const leads = await as(users.owner, "select email from site_pack_requests");
  assert.equal(leads.rows.length, 2);
});

/** A GeoJSON file with one small square per entry. */
function plotFile(...plots) {
  return JSON.stringify({
    type: "FeatureCollection",
    features: plots.map(({ at = [36.7, -1.2], geometry, ...properties }) => {
      const [x, y] = at;
      const ring = [
        [x, y],
        [x + 0.001, y],
        [x + 0.001, y + 0.001],
        [x, y + 0.001],
        [x, y],
      ];
      return {
        type: "Feature",
        properties,
        geometry: geometry ?? { type: "Polygon", coordinates: [ring] },
      };
    }),
  });
}

const importPlots = (person, slug, file) =>
  as(users[person], "select import_plots($1, $2) as count", [slug, file]);

test("plots and projects: only the organisation's owners and admins can edit", async () => {
  const edits = [
    "update parcels set sales_status = 'reserved' where code = 'A-1' returning organisation_id",
    "update projects set name = 'Renamed' returning organisation_id",
  ];
  for (const person of ["owner", "admin", "analyst", "viewer", "suspended", "other", "outsider"]) {
    for (const sql of edits) {
      const { rows } = await as(users[person], sql);
      const expected =
        person === "other" ? theirs : ["owner", "admin"].includes(person) ? ours : null;
      assert.deepEqual(
        rows.map((row) => row.organisation_id),
        expected ? [expected] : [],
        person,
      );
    }
  }
  for (const sql of edits) await assert.rejects(as(null, sql), /permission denied/);
});

test("projects: clients cannot claim their outlines are verified", async () => {
  await assert.rejects(
    as(users.owner, "update projects set boundary_verified_by = 'Me'"),
    /permission denied/,
  );
  await db.query(
    "update projects set boundary_verified_by = 'A Surveyor' where organisation_id = $1",
    [ours],
  );
  await as(users.owner, "update projects set boundary_source = 'A new drawing'");
  const { rows } = await as(users.owner, "select boundary_verified_by as by from projects");
  assert.equal(rows[0].by, null);
});

test("create_project: only for the caller's own organisation", async () => {
  const create = (person, organisation) =>
    as(
      users[person],
      "select create_project($1, 'Ridge', '', 'Masterplan', '2027-01-01') as slug",
      [organisation],
    );
  for (const person of ["analyst", "viewer", "suspended", "other", "outsider"]) {
    await assert.rejects(create(person, ours), /Only owners and admins/, person);
  }
  await assert.rejects(create("owner", null), /Only owners and admins/);
  assert.match((await create("admin", ours)).rows[0].slug, /^ridge-[0-9a-f]{6}$/);
});

test("import_plots: isolated, validated, and all or nothing", async () => {
  for (const person of ["analyst", "viewer", "suspended", "other", "outsider"]) {
    await assert.rejects(importPlots(person, "project-0", plotFile({ code: "X" })), /Only owners/);
  }
  const bad = [
    [plotFile(), /no plots/],
    ["{}", /no plots/],
    [plotFile({ status: "sold" }), /needs a "code"/],
    [plotFile({ code: "B-1" }, { code: "B-1" }), /more than once/],
    [plotFile({ code: "B-1", status: "maybe" }), /status must be/],
    [plotFile({ code: "B-1", price_kes: "8.5m" }), /whole number/],
    [plotFile({ code: "B-1", at: [-1.2, 36.7] }), /outside Kenya/],
    [
      plotFile({ code: "B-1", geometry: { type: "Point", coordinates: [36, -1] } }),
      /single polygon/,
    ],
    [
      plotFile({ code: "B-1", geometry: { type: "Polygon", coordinates: "x" } }),
      /could not be read/,
    ],
    [
      plotFile({
        code: "B-1",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [36, -1],
              [36.1, -1.1],
              [36.1, -1],
              [36, -1.1],
              [36, -1],
            ],
          ],
        },
      }),
      /crosses itself/,
    ],
    [plotFile({ code: "B-1" }, { code: "B-2", status: "maybe" }), /B-2/],
  ];
  for (const [file, message] of bad) {
    await assert.rejects(importPlots("owner", "project-0", file), message);
  }
  const codes =
    "select code, sales_status, price_kes::int from parcels where code like 'B-%' order by code";
  assert.deepEqual((await as(users.owner, codes)).rows, []);

  await importPlots(
    "owner",
    "project-0",
    plotFile({ code: "B-1", status: "Sold", price_kes: "8,500,000" }, { code: "B-2" }),
  );
  // A second file without status or price must not reset them.
  await importPlots("admin", "project-0", plotFile({ code: "B-1", at: [36.71, -1.2] }));
  assert.deepEqual((await as(users.owner, codes)).rows, [
    { code: "B-1", sales_status: "sold", price_kes: 8500000 },
    { code: "B-2", sales_status: "available", price_kes: null },
  ]);
});

test("parcels: only the organisation's owners and admins can delete", async () => {
  for (const person of ["analyst", "viewer", "suspended", "other", "outsider"]) {
    const { rows } = await as(users[person], "delete from parcels where code = 'B-2' returning id");
    assert.deepEqual(rows, [], person);
  }
  const { rows } = await as(users.admin, "delete from parcels where code = 'B-2' returning id");
  assert.equal(rows.length, 1);
});

test("get_project_map: members only, published or not", async () => {
  const map = async (person) =>
    (await as(users[person], "select get_project_map('project-0') as map")).rows[0]?.map ?? null;
  assert.equal((await map("viewer")).organisation, "Our Homes");
  for (const person of ["suspended", "other", "outsider"]) assert.equal(await map(person), null);
  await assert.rejects(as(null, "select get_project_map('project-0')"), /permission denied/);
  await assert.rejects(as(users.owner, "select private.sales_map(null)"), /permission denied/);
});

test("get_team: colleagues only", async () => {
  const team = async (person) =>
    (await as(users[person], "select email from get_team($1)", [ours])).rows.length;
  assert.equal(await team("viewer"), 5);
  for (const person of ["suspended", "other", "outsider"]) assert.equal(await team(person), 0);
  await assert.rejects(as(null, "select get_team($1)", [ours]), /permission denied/);
});

test("invitations: one use, for one email, by owners and admins only", async () => {
  const token = "a-secret-token";
  const hash = "select encode(sha256(convert_to($1, 'UTF8')), 'hex') as hash";
  const tokenHash = (await db.query(hash, [token])).rows[0].hash;
  const invite = (person, role = "analyst", email = " Invitee@Example.com ") =>
    as(users[person], "select create_invitation($1, $2, $3, $4)", [ours, email, role, tokenHash]);
  const accept = (person) =>
    as(person && users[person], "select accept_invitation($1) as id", [token]);
  await addUser("invitee");
  await addUser("unconfirmed");
  await db.query("update auth.users set email_confirmed_at = null where id = $1", [
    users.unconfirmed,
  ]);

  for (const person of ["analyst", "viewer", "suspended", "other", "outsider"]) {
    await assert.rejects(invite(person), /Only owners and admins/, person);
  }
  await assert.rejects(invite("owner", "owner"), /check constraint/);
  await assert.rejects(invite("owner", "admin", "viewer@example.com"), /already in the team/);

  await invite("admin", "viewer", "unconfirmed@example.com");
  await assert.rejects(accept("unconfirmed"), /different email/);
  await as(
    users.owner,
    "select cancel_invitation(id) from invitations where email = 'unconfirmed@example.com'",
  );

  await invite("owner", "viewer");
  await invite("admin"); // Replaces the first.
  const seen = await as(null, "select get_invitation($1) as invitation", [token]);
  assert.deepEqual(seen.rows[0].invitation, {
    organisation: "Our Homes",
    email: "invitee@example.com",
    role: "analyst",
  });
  await assert.rejects(accept(null), /permission denied/);
  await assert.rejects(accept("outsider"), /different email/);

  await db.query(
    "update invitations set expires_at = now() - interval '1 second' where token_hash = $1",
    [tokenHash],
  );
  await assert.rejects(accept("invitee"), /expired/);
  await db.query(
    "update invitations set expires_at = now() + interval '1 day' where token_hash = $1",
    [tokenHash],
  );
  assert.equal((await accept("invitee")).rows[0].id, ours);
  await assert.rejects(accept("invitee"), /already used/);
});

test("cancel_invitation: not for other organisations", async () => {
  const { rows } = await db.query(
    "select id from invitations where email = 'new@example.com' and organisation_id = $1",
    [ours],
  );
  await assert.rejects(
    as(users.other, "select cancel_invitation($1)", [rows[0].id]),
    /no longer open/,
  );
  await assert.rejects(
    as(users.viewer, "select cancel_invitation($1)", [rows[0].id]),
    /no longer open/,
  );
});

test("change_member: owners are protected and outsiders refused", async () => {
  const idOf = async (person) =>
    (await db.query("select id from memberships where user_id = $1", [users[person]])).rows[0].id;
  const change = async (person, target, role) =>
    as(users[person], "select change_member($1, $2)", [await idOf(target), role]);
  for (const person of ["analyst", "viewer", "suspended", "other", "outsider"]) {
    await assert.rejects(change(person, "viewer", "admin"), /Only owners and admins/, person);
  }
  await assert.rejects(change("admin", "owner", "viewer"), /owner cannot/);
  await assert.rejects(change("admin", "viewer", "owner"), /Choose admin/);
  await change("admin", "invitee", "viewer");
  await change("owner", "invitee", null);
  const { rows } = await as(users.invitee, "select id from organisations");
  assert.deepEqual(rows, []);
});

test("approval: clients cannot approve themselves or publish without it", async () => {
  const approve = (value) =>
    db.query("update organisations set is_approved = $2 where id = $1", [ours, value]);
  const publicView = async () => {
    const { rows } = await as(
      null,
      "select get_sales_map('project-0') as map, get_sales_map_origins('project-0') as origins",
    );
    return rows[0];
  };
  const ask = (person) =>
    as(users[person], "select request_approval($1) as first", [ours]).then(
      ({ rows }) => rows[0].first,
    );
  const publish = "update projects set is_published = true where slug = 'project-0' returning slug";

  await approve(false);
  // Published earlier, but no longer approved: hidden, and closed to enquiries.
  assert.deepEqual(await publicView(), { map: null, origins: null });
  await assert.rejects(
    as(
      null,
      "select submit_sales_lead('project-0', 'A-1', 'Test Person', 'a@example.com', null, null, 'I agree')",
    ),
    /not open for enquiries/,
  );
  await db.exec("update projects set is_published = false where slug = 'project-0'");

  await assert.rejects(
    as(users.owner, "update organisations set is_approved = true"),
    /permission denied/,
  );
  await assert.rejects(as(users.owner, publish), /need to approve/);
  for (const person of ["analyst", "viewer", "suspended", "other", "outsider"]) {
    await assert.rejects(ask(person), /Only owners and admins/, person);
  }
  assert.equal(await ask("owner"), true);
  assert.equal(await ask("admin"), false);

  await approve(true);
  assert.equal((await as(users.owner, publish)).rows.length, 1);
  assert.equal((await publicView()).map.organisation, "Our Homes");
});

test("get_lead_alert: for our server only, and quiet during a flood", async () => {
  const sql = "select get_lead_alert('project-0') as alert";
  await assert.rejects(as(null, sql), /permission denied/);
  await assert.rejects(as(users.owner, sql), /permission denied/);
  const alert = () =>
    db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (await tx.query(sql)).rows[0]?.alert ?? null;
    });
  assert.deepEqual((await alert()).emails.sort(), ["admin@example.com", "owner@example.com"]);
  await db.exec(`
    insert into site_pack_requests (parcel_id, full_name, email, organisation_id, project_id)
    select 'A-1', 'Test Person', 'a@example.com', organisation_id, id
    from projects, generate_series(1, 25) where slug = 'project-0'
  `);
  assert.equal(await alert(), null);
});

test("every function in public refuses visitors unless it is meant for them", async () => {
  const { rows } = await db.query(`
    select distinct p.proname from pg_proc p
    left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
    where p.pronamespace = 'public'::regnamespace and d.objid is null
      and has_function_privilege('anon', p.oid, 'execute')
    order by 1
  `);
  assert.deepEqual(
    rows.map((row) => row.proname),
    ["get_invitation", "get_sales_map", "get_sales_map_origins", "submit_sales_lead"],
  );
});
