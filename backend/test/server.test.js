import assert from "node:assert/strict";
import test from "node:test";
import { canWriteAction } from "../src/middleware/auth.middleware.js";
import { readFile } from "node:fs/promises";
import prisma from "../src/config/prisma.js";

test("generated Prisma Client exposes the models in the deployed schema", async () => {
  const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  for (const [, model] of schema.matchAll(/^model\s+(\w+)\s*\{/gm)) {
    const name = model[0].toLowerCase() + model.slice(1);
    assert.equal(typeof prisma[name]?.findUnique, "function",
      `Missing Prisma Client model ${model}. Run npm run postinstall in backend.`);
  }
});

test("PostgreSQL schema contains every field used by the legacy Sheets API", async () => {
  const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  const incidents = await readFile(
    new URL("../src/services/incident.service.js", import.meta.url),
    "utf8",
  );
  assert.match(schema, /provider\s*=\s*"postgresql"/);
  assert.match(schema, /^\s*dense\s+Int\s+/m);
  assert.match(schema, /^\s*night\s+Int\?/m);
  const fieldLists = [
    incidents.match(/const stringFields = \[([\s\S]*?)\];/)?.[1],
    incidents.match(/const numberFields = \[([\s\S]*?)\];/)?.[1],
  ];
  assert.ok(fieldLists.every(Boolean), "expected backend incident field lists");
  const fields = ["id", "night", ...fieldLists.flatMap((list) =>
    [...list.matchAll(/"([^"]+)"/g)].map(([, field]) => field),
  )];
  for (const field of fields) {
    assert.match(schema, new RegExp(`^\\s*${field}\\s+`, "m"), `${field} is in Prisma schema`);
  }
});

test("Excel imports have PostgreSQL persistence and API actions", async () => {
  const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  const excelService = await readFile(
    new URL("../src/services/excel.service.js", import.meta.url),
    "utf8",
  );
  const controller = await readFile(
    new URL("../src/controllers/api.controller.js", import.meta.url),
    "utf8",
  );
  assert.match(schema, /model ExcelImportState\s*{/);
  assert.match(controller, /action === "excelData"/);
  assert.match(controller, /action === "saveExcelData"/);
  assert.match(controller, /action === "importExcel"/);
  assert.match(excelService, /prisma\.\$transaction/);
});

test("authenticated sessions and role permissions gate API access", async () => {
  const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  const roleMigration = await readFile(
    new URL(
      "../prisma/migrations/20261214103000_employee_incident_entry/migration.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const routes = await readFile(
    new URL("../src/routes/api.routes.js", import.meta.url),
    "utf8",
  );
  const middleware = await readFile(
    new URL("../src/middleware/auth.middleware.js", import.meta.url),
    "utf8",
  );
  const controller = await readFile(
    new URL("../src/controllers/api.controller.js", import.meta.url),
    "utf8",
  );

  assert.match(schema, /enum UserRole\s*{\s*ADMIN\s+GUEST\s+EMPLOYEE\s*}/);
  assert.match(schema, /role\s+UserRole\s+@default\(GUEST\)/);
  assert.match(roleMigration, /RENAME VALUE 'EMPLOYEE' TO 'GUEST'/);
  assert.match(roleMigration, /ADD VALUE 'EMPLOYEE'/);
  assert.match(schema, /model AuthSession\s*{/);
  assert.match(controller, /action === "session"/);
  assert.match(controller, /response\.cookie\(SESSION_COOKIE, result\.token/);
  assert.match(middleware, /sameSite: crossOrigin \? "none" : "strict"/);
  assert.match(middleware, /response\.status\(401\)/);
  assert.match(middleware, /canWriteAction\(request\.authSession\.user\.role, action\)/);
  assert.match(routes, /router\.get\("\/", loadOptionalSession, requireApiReadAccess/);
  assert.match(routes, /router\.post\("\/", parseTextJsonBody, requireApiWriteAccess/);
  for (const action of ["createUser", "updateUser", "deleteUser", "importExcel", "replaceAll", "clearIncidents"]) {
    assert.ok(controller.includes(`action === "${action}"`), `${action} remains routed`);
  }
});

test("EMPLOYEE can only create incidents; GUEST remains read-only", () => {
  assert.equal(canWriteAction("ADMIN", "delete"), true);
  assert.equal(canWriteAction("EMPLOYEE", "add"), true);
  assert.equal(canWriteAction("EMPLOYEE", "bulk"), true);
  for (const action of [
    "update",
    "delete",
    "replaceAll",
    "importExcel",
    "saveExcelData",
    "saveSharedState",
    "clearIncidents",
    "createUser",
    "updateUser",
    "deleteUser",
  ]) {
    assert.equal(canWriteAction("EMPLOYEE", action), false, `${action} is not allowed`);
    assert.equal(canWriteAction("GUEST", action), false, `${action} is not allowed for guests`);
  }
  assert.equal(canWriteAction("GUEST", "add"), false);
  assert.equal(canWriteAction("GUEST", "bulk"), false);
});

test("backend entry point bootstraps the admin and starts the Express application", async () => {
  const entry = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(entry, /startServer/);
  assert.match(entry, /ensureBootstrapAdmin\(prisma\)/);
  assert.match(entry, /app\.listen\(port, host/);
  assert.match(app, /apiRouter/);
  assert.match(app, /errorHandler/);
});

test("configured frontend origin receives credentialed CORS and cross-origin session cookies", async () => {
  const previousFrontendOrigin = process.env.FRONTEND_ORIGIN;
  process.env.FRONTEND_ORIGIN = "https://frontend.example";
  const { default: app } = await import("../src/app.js");
  const { sessionCookieOptions } = await import("../src/middleware/auth.middleware.js");
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api`, {
      method: "OPTIONS",
      headers: { Origin: "https://frontend.example" },
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "https://frontend.example");
    assert.equal(response.headers.get("access-control-allow-credentials"), "true");

    const denied = await fetch(`http://127.0.0.1:${address.port}/api`, {
      method: "OPTIONS",
      headers: { Origin: "https://other.example" },
    });
    assert.equal(denied.status, 403);
    assert.equal(sessionCookieOptions().sameSite, "none");
    assert.equal(sessionCookieOptions().secure, true);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    if (previousFrontendOrigin === undefined) {
      delete process.env.FRONTEND_ORIGIN;
    } else {
      process.env.FRONTEND_ORIGIN = previousFrontendOrigin;
    }
  }
});
