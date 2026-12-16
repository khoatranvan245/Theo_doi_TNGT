import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../public/scripts/runtime.js", import.meta.url), "utf8");
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return source.slice(a, b);
}
const runtime = [
  section("const $ = (id)", "function toast("),
  section("const renameRoute =", "const routeOf ="),
  section("const rk = (s)", "function editImportError("),
  section("const isJunkRoute =", "let RFIX"),
  section("function excelImportSnapshot()", "async function processExcelImport("),
].join("\n");

function setup(values, action = "apply") {
  class ReviewDialog extends EventTarget {
    attempts = [];
    showModal() {
      this.attempts.push(elements.importRoutesRows.innerHTML);
      const choice = Array.isArray(action) ? action.shift() : action;
      const event = new Event(choice === "escape" ? "cancel" : "submit", { cancelable: true });
      event.submitter = { value: choice };
      assert.equal(this.dispatchEvent(event), false);
    }
    close() {}
  }
  const elements = {
    impIncMsg: {}, impIncLog: {}, importRoutesTitle: {},
    importRoutesRows: {
      querySelectorAll: () => values.map(value => ({
        querySelector: selector => ({
          value: selector.includes("office") ? value.office || "" : value.route ?? value,
        }),
      })),
      replaceChildren() { this.innerHTML = ""; },
    },
    importRoutesDialog: new ReviewDialog(),
  };
  const S = {
    routeReg: [{ route: "QL.1", office: "III.1" }, { route: "QL.24", office: "III.2" }],
    incidents: [{ route: "Tên lạ" }], settings: {},
  };
  const context = vm.createContext({
    S, AbortController, OFFICES: ["III.1", "III.2", "III.3", "III.4"], document: { getElementById: id => elements[id] },
    XLSX: { utils: { sheet_to_json: sheet => sheet } },
    readWorkbookFile: async Sheets => ({ SheetNames: Object.keys(Sheets), Sheets }),
    IS_EMPLOYEE: true, IS_ADMIN: false, FIELDS: [], ROUTES: [{code: "QL24"}],
    importedRouteNames: () => [], detectOffice: () => "", okLL: () => false,
    cs: String, normMg: String, suggestLevel: () => "", groupOf: () => "U",
    computeCoords: route => route === "QL.24" ? [15, 108] : null,
    incKey: i => [i.datetime, i.route, i.km, i.m].join("|"),
    mergeIncidents: added => ({ added, dup: 0, conflicts: [] }),
    saveInc() {}, applyCompanies() {}, populateFilters() {}, renderAll() {},
    conflictHtml: () => "", toast() {},
  });
  vm.runInContext(runtime, context);
  return { elements, S, context, run: context.importIncidentsFile };
}

const header = ["Ngày giờ", "Tuyến đường", "Km"];
const row = name => ["2026-11-07 14:30", name, 10];

test("route fix shows full segment names in suggestions and remaining options", () => {
  const { context, elements, S } = setup([]);
  const route = "Đường Hồ Chí Minh - Gia Lai";
  S.routeReg = [
    { route, label: route + " (TT. Pleiku)", office: "III.1", kmFrom: 0, kmTo: 10 },
    { route, label: route + " (Đoạn A & B)" },
    { route: "QL.24", label: " " },
  ];
  elements.routeFixBody = {};
  elements.routeFixModal = { classList: { add() {} } };
  Object.assign(context, {
    MG_B: "BOT",
    routeIssues: () => [{ route: "Hồ Chí Minh", n: 1, type: "name" }],
    routeSuggest: () => [{ reg: S.routeReg[0] }],
    RFIX: {},
  });
  vm.runInContext(section("const rfLabel =", "function closeRouteFix()"), context);
  context.openRouteFix();
  const html = elements.routeFixBody.innerHTML;
  assert.ok(html.includes(`value="0" selected>${route} (TT. Pleiku) [III.1] (Km 0–10)</option>`));
  assert.ok(html.includes(`value="1">${route} (Đoạn A &amp; B)</option>`));
  assert.ok(html.includes('value="2">QL.24</option>'));
});

test("review uses sheet and row, then recalculates office, coordinates and duplicates", async () => {
  const { elements, S, run } = setup(["QL.1", "QL.24", "QL.1"]);
  const result = await run({
    A: [header, row("Tên lạ"), row("Tên lạ"), row("QL1A")],
    B: [header, row("")],
  });
  assert.match(elements.importRoutesTitle.textContent, /3 dòng/);
  assert.equal(result.errs.length, 0);
  assert.equal(result.mr.added.length, 2);
  assert.equal(result.mr.added[1].office, "III.2");
  assert.equal(result.mr.added[1].lat, 15);
  assert.equal(S.incidents[0].route, "Tên lạ");
});

test("cancel stops import and unassigned rows retain normal validation", async () => {
  const file = { A: [header, row("<lạ>"), row("")] };
  const cancelled = setup([], "cancel");
  assert.equal(await cancelled.run(file), null);
  assert.match(cancelled.elements.importRoutesDialog.attempts[0], /&lt;lạ&gt;/);
  const result = await setup(["", ""]).run(file);
  assert.equal(result.mr.added[0].route, "<lạ>");
  assert.equal(result.errs[0].row, 3);
});

test("default route codes are recognized without a registry", async () => {
  const { elements, S, run } = setup([]);
  S.routeReg = [];
  await run({ A: [[...header, "Văn phòng"], [...row("QL24"), "III.1"]] });
  assert.equal(elements.importRoutesTitle.textContent, undefined);
});

test("cancelled mixed workbook cannot register routes for the next file in a batch", async () => {
  const { run, context, S, elements } = setup(["QL.1"], ["cancel", "apply"]);
  Object.assign(context, {
    IS_EMPLOYEE: false, IS_ADMIN: true, structuredClone,
    renderRoutes() {}, renderReg() {}, renderMonthly() {}, dupPolicy: () => "keep",
    importRouteSheets() {
      S.routeReg.push({ route: "Tên lạ", office: "III.1" });
      return { rpt: [], office: "III.1", rg: { n: 1 } };
    },
  });
  elements.monthlyMsg = { insertAdjacentHTML() {} };
  const ids = { msg: "monthlyMsg", log: null };
  assert.equal(await run({
    Routes: [["Tên quốc lộ", "Lý trình đầu", "Lý trình cuối"]],
    A: [header, row("Tên lạ"), row("Tuyến khác")],
  }, ids), null);
  assert.equal(S.routeReg.length, 2);
  const result = await run({ B: [header, row("Tên lạ")] }, ids);
  assert.equal(elements.importRoutesDialog.attempts.length, 2);
  assert.equal(result.mr.added[0].route, "QL.1");
});

test("a narrative with a date and chainage can be assigned a missing route", async () => {
  const { run, elements } = setup(["QL.24"]);
  const result = await run({ TNGT: [
    ["Diễn biến"],
    ["Vào lúc 14h30 ngày 07/11/2026 tại Km10+500 xảy ra vụ tai nạn giao thông làm 1 người bị thương."],
  ] });
  assert.match(elements.importRoutesTitle.textContent, /1 dòng/);
  assert.equal(result.mr.added[0].route, "QL.24");
  assert.equal(result.mr.added[0].m, 500);
});

test("narrative imports use the story only for missing casualty columns", async () => {
  const story = "Vào lúc 14h30 ngày 07/11/2026 tại Km10+500 xảy ra vụ tai nạn giao thông làm 2 người chết và 3 người bị thương.";
  for (const [titles, values, expected] of [
    [["Chết (người)", "Bị thương (người)"], [0, 1], [0, 1]],
    [["Chết", "Bị thương"], [1, "0"], [1, 0]],
    [["Số người chết", "Số người bị thương"], ["", null], [0, 0]],
    [["Chết (người)"], [0], [0, 3]],
    [["Bị thương (người)"], [0], [2, 0]],
    [[], [], [2, 3]],
  ]) {
    const { run } = setup(["QL.24"]);
    const result = await run({ TNGT: [
      ["Diễn biến", ...titles],
      [story, ...values],
    ] });
    const incident = result.mr.added[0];
    assert.deepEqual([incident.deaths, incident.injured], expected, titles.join(", "));
  }
});

test("missing offices prompt even for known routes and are applied before merging", async () => {
  const { run, elements, S } = setup([
    { route: "", office: "III.3" },
    { route: "QL.24", office: "" },
    { route: "", office: "III.4" },
  ]);
  Object.assign(S.routeReg[0], { kmFrom: 50, kmTo: 100 });
  const result = await run({
    A: [header, row("QL1"), [...row("QL1").slice(0, 2), 12], row("QL24")],
    B: [header, [...row("QL1").slice(0, 2), 15]],
  });
  assert.match(elements.importRoutesTitle.textContent, /3 dòng/);
  const html = elements.importRoutesDialog.attempts[0];
  assert.equal(html.match(/data-field="office"/g).length, 3);
  assert.match(html, /Giữ QL.1/);
  assert.deepEqual(Array.from(result.mr.added, i => i.office), ["III.3", "III.2", "III.2", "III.4"]);
  assert.doesNotMatch(elements.impIncLog.innerHTML, /chưa xác định được Văn phòng/);
});

test("narrative route with missing office can be reviewed repeatedly after cancel", async () => {
  const { run, elements, S } = setup([{ route: "", office: "III.3" }], ["cancel", "escape", "apply"]);
  S.routeReg[0].office = "";
  const file = { TNGT: [
    ["Diễn biến"],
    ["QL1", "Vào lúc 14h30 ngày 07/11/2026 tại Km10+500 xảy ra vụ tai nạn giao thông làm 1 người bị thương."],
  ] };
  assert.equal(await run(file), null);
  assert.equal(await run(file), null);
  const result = await run(file);
  assert.equal(elements.importRoutesDialog.attempts.length, 3);
  assert.equal(result.mr.added[0].route, "QL.1");
  assert.equal(result.mr.added[0].office, "III.3");
});
