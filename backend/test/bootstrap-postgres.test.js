import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readdir } from "node:fs/promises";
import { migrate } from "../test-support/migrate.js";
import test from "node:test";
import { createSessionToken } from "../src/utils/auth.js";
import { responseIncident } from "../src/services/incident.service.js";

test("bootstrap preserves all incident fields, respects roles and negotiates gzip", {
  skip: !process.env.TEST_DATABASE_URL && "Set TEST_DATABASE_URL to an isolated PostgreSQL database",
}, async t => {
  const schema = "test_bootstrap_" + randomUUID().replaceAll("-", "");
  const url = new URL(process.env.TEST_DATABASE_URL);
  url.searchParams.set("schema", schema);
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = url.href;
  const { default: db } = await import("../src/config/prisma.js");
  const { default: app } = await import("../src/app.js");
  t.after(async () => {
    await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
    await db.$disconnect();
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  });
  await db.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"');
  const migrations = new URL("../prisma/migrations/", import.meta.url);
  for (const name of (await readdir(migrations)).filter(n => /^\d/.test(n)).sort()) {
    await migrate(db, name);
  }
  const token = createSessionToken();
  const user = await db.user.create({ data: {
    email: "viewer@example.test", role: "GUEST", name: "Tester", passwordHash: "unused",
    sessions: { create: { tokenHash: token.tokenHash, expiresAt: new Date(Date.now() + 60000) } },
  } });
  await db.incident.createMany({ data: [
    { id: "b", night: 0, src: "import", narrative: "Diễn biến".repeat(200) },
    { id: "a", night: null, lat: 16.42, km: 43.53, period: "2026-05" },
  ] });
  const handling = { version: 1, value: [{ route: "QL1", note: "internal" }] };
  await db.excelImportState.create({ data: { id: "handling", data: handling } });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const api = `http://127.0.0.1:${server.address().port}/api?action=bootstrap`;
  const get = encoding => fetch(api, { headers: {
    cookie: "tngt_session=" + token.token, "accept-encoding": encoding,
  } });
  assert.equal((await fetch(api)).status, 401);
  const response = await get("gzip");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-encoding"), "gzip");
  assert.match(response.headers.get("vary"), /Accept-Encoding/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const { data } = await response.json();
  const expected = await db.incident.findMany({ orderBy: [{ datetime: "asc" }, { id: "asc" }] });
  assert.deepEqual(data.incidents, expected.map(responseIncident));
  assert.deepEqual(data.shared.handling.value, [{ route: "QL1" }]);
  assert.deepEqual(data.overview.routeNames, []);
  assert.equal(data.overview.routeSheets, undefined);
  await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  const plain = await get("identity");
  assert.equal(plain.headers.get("content-encoding"), null);
  assert.deepEqual((await plain.json()).data.shared.handling, handling);
  await db.user.update({ where: { id: user.id }, data: { active: false } });
  assert.equal((await get("gzip")).status, 401);
});
