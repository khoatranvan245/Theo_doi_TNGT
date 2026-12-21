import assert from "node:assert/strict";
import test,{after} from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

import {createServer} from "vite";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {fileURLToPath} from "node:url";
const server=await createServer({root:fileURLToPath(new URL("../",import.meta.url)),configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
after(()=>server.close());
const load=file=>server.ssrLoadModule("/src/"+file);
const render=(Component,props)=>renderToStaticMarkup(createElement(Component,props));
const {feedback,importReviewView,routeFixFormView,notifyUser}=await load("runtime/core/feedback.js");
const {ImportReviewRows}=await load("components/excel/ImportReviewRows.jsx");
const {IncidentImportResult}=await load("components/excel/IncidentImportResult.jsx");
const {RouteSheets}=await load("components/routes/RouteTables.jsx");
const {RouteRowForm}=await load("components/routes/RouteRowForm.jsx");
const {RouteFixForm}=await load("components/routes/RouteFixForm.jsx");
const state=await load("runtime/core/state.js");
// Isolate workbook UI flows with the same mocked dialogs and persistence as the browser.
const sources = new Map();
for (const name of [
  "core/format", "routes/lookup", "routes/editor", "routes/table", "routes/fixes",
  "excel/workbook", "excel/coordinates", "excel/importIncidents", "excel/incidentParser",
  "excel/importSession", "excel/mergeSheets", "events",
]) {
  sources.set(name, await readFile(new URL(`../src/runtime/${name}.js`, import.meta.url), "utf8"));
}
function section(name, start, end = "export {") {
  const source = sources.get(name);
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, name + ": " + start);
  return source.slice(a, b);
}
const runtime = [
  section("excel/workbook", "function visibleSheetRows(", "async function downloadTemplate()"),
  section("core/format", "const $ = (id)", "function toast("),
  section("core/format", "const rk = (s)", "const cs ="),
  section("routes/lookup", "const renameRoute =", "const routeOf ="),
  section("routes/lookup", "const isJunkRoute =", "const projName"),
  section("excel/coordinates", "function parseKmCell(", "const kmCellVal"),
  section("excel/incidentParser", "function buildRouteIndex("),
  section("excel/importIncidents", "let __unmatched", "function editImportError("),
  section("excel/importSession", "function excelImportSnapshot()", "async function processExcelImport("),
].join("\n");

function setup(values, action = "apply") {
  class ReviewDialog extends EventTarget {
    attempts = [];
    showModal() {
      this.attempts.push(render(ImportReviewRows));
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
      querySelectorAll: selector => selector === "tr[data-review-row]" && values.map(value => ({
        querySelector: selector => ({
          value: selector.includes("office") ? value.office || "" : value.route ?? value,
          selectedOptions: [{ dataset: { segment: value.segment } }],
        }),
      })),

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
    feedback,notifyUser,importReviewView,routeFixFormView,toast() {},
  });
  vm.runInContext(runtime, context);
  return { elements, S, context, run: context.importIncidentsFile };
}

const header = ["Ngày giờ", "Tuyến đường", "Km"];

test("Excel import respects hidden columns relative to the worksheet range", async () => {
  const context = vm.createContext({
    XLSX: {
      read: (_, options) => {
        assert.equal(options.cellStyles, true);
        return {
          "!ref": "C2:G4",
          "!cols": [,, { hidden: true }, {}, { hidden: true }, {}, { hidden: true }],
          rows: [["ID", "Tên", "Ghi chú", "Km", "Mã"], ["", "", "", "", ""], [1, "QL.1", "x", 0, 2]],
        };
      },
      utils: { sheet_to_json: ws => ws.rows, decode_range: () => ({ s: { c: 2 } }) },
    },
  });
  vm.runInContext(section("excel/workbook", "async function readWorkbookFile(", "async function downloadTemplate()"), context);
  const ws = await context.readWorkbookFile({ name: "test.xlsx", arrayBuffer: async () => [] });
  assert.deepEqual(context.visibleSheetRows(ws), [["Tên", "Km"], ["", ""], ["QL.1", 0]]);
  ws["!cols"].forEach(c => { c.hidden = false; });
  assert.deepEqual(context.visibleSheetRows(ws), ws.rows);
});

test("route import skips hidden sheets, blank rows and VP1 column numbers after the header", () => {
  const prefix = [["parentid"], [], [], ["ID", "", "", "Tên tuyến", "Km"]];
  const data = [["", "", "", "QL.1 (5)", 0], [0], [false], ["(5)", "Đoạn A"]];
  const rows = [...prefix, [""], ["(1)", "(2)", "(3)", "(5)", "(7)"], data[0],
    ["  ", null], [], [" (5) "], ...data.slice(1)];
  const context = vm.createContext({
    wb: { SheetNames: ["lookup", "routes"], Workbook: { Sheets: [{ Hidden: 2 }, {}] },
      Sheets: { routes: [...rows, ...Array.from({ length: 6236 }, () => [""])] } },
    XLSX: { utils: { sheet_to_json: sheet => sheet } },
    S: { routeSheets: [], routeMap: {} }, findMergeTarget: () => null,
    mk: s => s.name, completeMap() {},
  });
  vm.runInContext(section("excel/workbook", "function visibleSheetRows(", "async function downloadTemplate()") +
    section("events", "const sheets = wb.SheetNames", "if (!sheets.length)") +
    section("excel/mergeSheets", "function cleanRouteRows(sheet)") +
    "for (const sheet of sheets) mergeRouteSheet({ ...sheet, headerRow: 3 });", context);
  assert.equal(context.S.routeSheets.length, 1);
  assert.deepEqual(context.S.routeSheets[0].aoa, [...prefix, ...data]);
});
const row = name => ["2026-11-07 14:30", name, 10];

test("route table and editor hide VP1 IDs and keep original mapping indices", async () => {
  const sheet = { headerRow: 1, aoa: [
    ["parentid", "vidagis_id", "long_route_name"],
    ["parentid", " VIDAGIS_ID ", "Tên tuyến"],
    ["internal-a", "internal-b", "QL.1"],
  ] };

 const {renderRoutes}=await load("runtime/routes/table.js");
 const {editRouteRow}=await load("runtime/routes/editor.js");
 const {mk}=await load("runtime/routes/lookup.js");
 Object.assign(state.S,{routeReg:[],incidents:[],routeSheets:[sheet],routeMap:{[mk(sheet)]:{name:"2"}}});
 renderRoutes();
 const html=render(RouteSheets);
  assert.doesNotMatch(html, /parentid|vidagis_id|internal-/i);
  assert.match(html, /× 1 cột/);
  assert.match(html, /value="2" selected="">Tên tuyến/);
  assert.match(html, /<td>QL\.1<\/td>/);
  for (const index of [2, -1]) {
    editRouteRow(0,index);
    assert.doesNotMatch(render(RouteRowForm), /parentid|vidagis_id|internal-|rr_[01]/i);
    assert.match(render(RouteRowForm), /id="rr_2"/);
  }
  assert.deepEqual(sheet.aoa[2], ["internal-a", "internal-b", "QL.1"]);
});

test("route fix shows full segment names in suggestions and remaining options", () => {
  const { context, elements, S } = setup([]);
  const route = "Đường Hồ Chí Minh - Gia Lai";
  S.routeReg = [
    { route, label: route + " (TT. Pleiku)", office: "III.1", kmFrom: 0, kmTo: 10 },
    { route, label: route + " (Đoạn A & B)" },
    { route: "QL.24", label: " " },
  ];
  state.S.routeReg=S.routeReg;

  Object.assign(context, {
    MG_B: "BOT",
    routeIssues: () => [{ route: "Hồ Chí Minh", n: 1, type: "name" }],
    routeSuggest: () => [{ reg: S.routeReg[0] }],
    RFIX: {},
  });
  vm.runInContext(section("routes/fixes", "function openRouteFix()", "function closeRouteFix()"), context);
  context.openRouteFix();
  const html = render(RouteFixForm);
  assert.ok(html.includes(`value="0" selected="">${route} (TT. Pleiku) [III.1] (Km 0–10)</option>`));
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

test("VP3 abbreviations use the registered name even with legacy incidents and aliases", async () => {
  const { S, run, elements } = setup([]);
  S.routeReg.push({ route: "Đường Hồ Chí Minh", office: "III.3" });
  S.incidents.push({ route: "QL.Hồ Chí Minh" });
  S.settings.routeAlias = { hcm: "QL.Hồ Chí Minh" };
  const result = await run({
    A: [header, row("ĐHCM")],
    B: [["TT", "Tên đường", "Diễn biến"], ["I", "ĐHCM"],
      [1, "HCM", "Vào lúc 14h30 ngày 07/11/2026 tại Km1428+500 xảy ra vụ tai nạn giao thông."]],
  });
  assert.equal(elements.importRoutesTitle.textContent, undefined);
  assert.equal(result.mr.added.length, 2);
  for (const incident of result.mr.added) assert.equal(incident.route, "Đường Hồ Chí Minh");
});

test("VP3 requests a route when HCM only occurs in historical data", async () => {
  const { S, run, elements } = setup(["QL.24"]);
  S.incidents.push({ route: "QL.Hồ Chí Minh" });
  const result = await run({ B: [["TT", "Tên đường", "Diễn biến"], ["I", "ĐHCM"],
    [1, "HCM", "Vào lúc 14h30 ngày 07/11/2026 tại Km1428+500 trên đường giao với QL1 xảy ra vụ tai nạn."]] });
  assert.match(elements.importRoutesDialog.attempts[0], />HCM</);
  assert.equal(result.mr.added[0].route, "QL.24");
});

test("review keeps details with each source row even before a route is found", async () => {
  const {run, elements} = setup(["QL.24", "QL.1"]);
  const result = await run({
    A: [[...header, "Diễn biến", "Chết", "Bị thương", "Nguyên nhân"],
      [...row(""), "Gần cầu <An> & đầu dốc", 0, 2, "Mất lái"]],
    B: [["Diễn biến"], ["Lúc 10h00 ngày 07/11/2026 tại Km45+200 gần cổng trường xảy ra tai nạn."]],
  });
  const html = elements.importRoutesDialog.attempts[0];
  assert.equal(html.match(/Xem chi tiết/g).length, 2);
  assert.equal(html.match(/aria-expanded="false"/g).length, 2);
  assert.match(html, /Gần cầu &lt;An&gt; &amp; đầu dốc/);
  assert.match(html, /Số người chết<\/dt><dd>0<\/dd>/);
  assert.match(html, /Mất lái/);
  assert.match(html, /gần cổng trường/);
  assert.deepEqual(Array.from(result.mr.added, i => i.route), ["QL.24", "QL.1"]);
});

test("out-of-range and wrong-office incidents can be assigned before merge", async () => {
  const { run, S, elements } = setup([{segment: 1}, {segment: 0}]);
  Object.assign(S.routeReg[0], {kmFrom: 50, kmTo: 100, mgmt: "Trực tiếp"});
  Object.assign(S.routeReg[1], {kmFrom: 0, kmTo: 20, mgmt: "BOT", project: "DA24"});
  const result = await run({A: [
    [...header, "Văn phòng"],
    [...row("QL1"), "III.1"],
    ["2026-11-07 14:30", "QL1", 60, "III.2"],
    ["2026-11-07 14:30", "QL1", 70, "III.1"],
  ]});
  assert.match(elements.importRoutesTitle.textContent, /2 dòng/);
  const html = elements.importRoutesDialog.attempts[0];
  assert.match(html, /Chưa khớp đoạn theo lý trình/);
  assert.match(html, /Khác Văn phòng quản lý/);
  assert.match(html, /Km0 – Km20 · BOT · DA24/);
  const [a,b] = result.mr.added;
  assert.deepEqual([a.route,a.office,a.mgmt,a.project,a.km,a.lat], ["QL.24","III.2","BOT","DA24",10,15]);
  assert.deepEqual([b.route,b.office,b.mgmt,b.km], ["QL.1","III.1","Trực tiếp",60]);
});

test("monthly assignments use the Excel row and update the incident before totaling", async () => {
  const {parseMonthlySheet} = await load("runtime/excel/monthlyParser.js");
  const {MG_B} = await load("runtime/core/constants.js");
  const {context, elements} = setup([{segment:1}]);
  context.parseMonthlySheet = parseMonthlySheet;
  Object.assign(context.S.routeReg[1], {mgmt:MG_B, project:"DA24"});
  const aoa = [["TT","TNGT"],["(1)"],["A","Văn phòng"],["I","Tuyến lạ"],
    [1,"Km10+500 ngày 07/11/2026","Gia Lai"]];
  const review = context.createRouteReview();
  context.reviewMonthlyRoutes([{aoa,name:"BC",r0:3}], "III.1", review);
  assert.equal(review.rows[0].row,8);
  assert.equal(review.rows[0].details.province, "Gia Lai");
  assert.match(review.rows[0].details.location, /Km10\+500/);
  const assignments = await context.chooseImportRoutes(review.rows, review.names);
  assert.equal(elements.importRoutesDialog.attempts.length,1);
  const res = parseMonthlySheet(aoa,"BC","III.1",{assignments},3);
  const i = res.incidents[0];
  assert.deepEqual([i.route,i.office,i.project,i.km,i.m,res.tot.B],["QL.24","III.2","DA24",10,500,1]);
  const {mergeIncidents} = await load("runtime/excel/mergeIncidents.js");
  const previous = {incidents: state.S.incidents, settings: state.S.settings, routeReg: state.S.routeReg};
  try {
    Object.assign(state.S, {
      incidents: [], routeReg: [],
      settings: {routeFix: {"ql24|III.2": {route:"QL.1"}}},
    });
    const merged = mergeIncidents([i]);
    assert.equal(merged.added[0].route, "QL.24");
    assert.equal("_assignedRoute" in merged.added[0], false);
  } finally {
    Object.assign(state.S, previous);
  }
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
  assert.doesNotMatch(render(IncidentImportResult,{data:feedback.impIncMsg.getSnapshot().incidents}), /chưa xác định được Văn phòng/);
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
