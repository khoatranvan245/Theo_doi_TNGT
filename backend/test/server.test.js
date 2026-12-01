import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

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

test("authenticated sessions gate reads and ADMIN role gates every write action", async () => {
  const schema = await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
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

  assert.match(schema, /enum UserRole\s*{\s*ADMIN\s+EMPLOYEE\s*}/);
  assert.match(schema, /model AuthSession\s*{/);
  assert.match(controller, /action === "session"/);
  assert.match(controller, /response\.cookie\(SESSION_COOKIE, result\.token/);
  assert.match(middleware, /sameSite: "strict"/);
  assert.match(middleware, /response\.status\(401\)/);
  assert.match(middleware, /request\.authSession\.user\.role !== "ADMIN"/);
  assert.match(routes, /router\.get\("\/", loadOptionalSession, requireApiReadAccess/);
  assert.match(routes, /router\.post\("\/", parseTextJsonBody, requireApiWriteAccess/);
  for (const action of ["createUser", "updateUser", "deleteUser", "importExcel", "replaceAll"]) {
    assert.ok(controller.includes(`action === "${action}"`), `${action} remains routed`);
  }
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
