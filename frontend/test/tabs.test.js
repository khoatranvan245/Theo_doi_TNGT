import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { visibleTabs } from "../src/runtime/navigation.js";

const server = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const { loaders } = await server.ssrLoadModule("/src/routes/PageRouter.jsx");
async function renderPage(tab, role = "ADMIN") {
  const { default: Page } = await loaders["tab-" + tab]();
  return renderToStaticMarkup(createElement(Page, { role }));
}

async function readModules(...names) {
  const sources = await Promise.all(
    names.map((name) => readFile(new URL(`../src/runtime/${name}.js`, import.meta.url), "utf8")),
  );
  return sources.join("\n");
}

test("BOT worksheet titles are unique and valid for Excel", async () => {
  const runtime = await readModules("reports/bot");
  const titles = [...runtime.matchAll(/\["(BOT-DNDA [^"]+)",/g)].map((m) => m[1]);
  assert.equal(titles.length, 3);
  assert.equal(new Set(titles.map((title) => title.toLowerCase())).size, titles.length);
  for (const title of titles) {
    assert.ok(title.length <= 31, title);
    assert.doesNotMatch(title, /[:\\/?*\[\]]/);
  }
});

test("injury threshold has one editable source and a derived upper limit", async () => {
  const markup = await renderPage("settings");
  assert.equal([...markup.matchAll(/id="s-bdInjOnly"/g)].length, 1);
  assert.match(markup, /<output [^>]*for="s-bdInjOnly"/);
});

test("each menu item loads a JSX page with its own section", async () => {
  const expected = visibleTabs("ADMIN").map(([id]) => "tab-" + id);
  assert.deepEqual(Object.keys(loaders), expected);
  for (const [id] of visibleTabs("ADMIN")) {
    const html = await renderPage(id);
    assert.ok(html.startsWith('<section id="tab-' + id + '" class="tab">'), id);
    assert.doesNotMatch(html, /\son(?:click|change|toggle)=/i);
  }
});

test("help covers exactly the functions available to each role", async () => {
  for (const role of ["ADMIN", "EMPLOYEE", "GUEST"]) {
    const html = await renderPage("help", role);
    const tabs = visibleTabs(role).filter(([id]) => id !== "help");
    const guides = [...html.matchAll(/<details>(.*?)<\/details>/gs)];
    assert.equal(guides.length, tabs.length);
    for (const [, guide] of guides) {
      assert.match(guide, /Mục đích.*<\/summary>/s);
      assert.match(guide, /<ol[^>]*>.*<li>.+<\/li>.*<\/ol>/s);
      assert.match(guide, /Lưu ý/);
    }
    assert.equal(html.includes("Xử lý / hồ sơ"), role === "ADMIN");
    assert.equal(html.includes("Nhập báo cáo của Văn phòng"), role === "ADMIN");
    assert.deepEqual(
      [...html.matchAll(/<button[^>]*>Mở ([^<]+)<\/button>/g)].map((match) => match[1]),
      tabs.map(([, label]) => label),
    );
    assert.equal(html.includes("Độ dài đoạn quét"), role === "ADMIN");
    assert.equal(html.includes("Nhân viên chỉ thêm"), role === "EMPLOYEE");
  }
});

test("JSX file controls follow user permissions", async () => {
  assert.match(await renderPage("entry"), /id="impIncPolicyLabel"/);
  const employee = await renderPage("entry", "EMPLOYEE");
  assert.doesNotMatch(employee, /id="impIncPolicyLabel"/);
  assert.match(employee, /Nhân viên chỉ thêm vụ mới/);
  assert.match(await renderPage("monthly"), /id="impMonthly"/);
  for (const role of ["GUEST", "EMPLOYEE"]) {
    assert.doesNotMatch(await renderPage("monthly", role), /id="impMonthly"/);
    assert.match(await renderPage("black", role), /<select [^>]*id="bSegLen"[^>]*disabled/);
  }
});

test("forms preserve initial selections and unique ids across mounted pages", async () => {
  const list = await renderPage("list");
  assert.match(list, /<option selected="">50<\/option>/);
  const ids = new Set();
  for (const [id] of visibleTabs("ADMIN")) {
    for (const [, key] of (await renderPage(id)).matchAll(/\bid="([^"]+)"/g)) {
      assert.ok(!ids.has(key), key);
      ids.add(key);
    }
  }
});

test("each incident in a blackspot review has a details button", async () => {
  const { spotRowsView } = await server.ssrLoadModule("/src/runtime/incidents/blackspots.js");
  const items = [2, 1].map(id => ({
    id, route: "QL.1", km: 10, m: id * 100, datetime: `2026-11-0${id}T08:00`,
    deaths: 0, injured: 1,
  }));
  const previous = spotRowsView.getSnapshot();
  try {
    spotRowsView.publish({ b: [{route: "QL.1", kmFrom: 10, kmTo: 11, items, rules: []}] });
    const html = await renderPage("black");
    const labels = Array.from(html.matchAll(/aria-label="Chi tiết vụ ([^"]+)"/g), m => m[1]);
    assert.equal(labels.length, 2);
    assert.match(labels[0], /10\+100/);
    assert.match(labels[1], /10\+200/);
  } finally {
    spotRowsView.publish(previous);
  }
});

test("route data page does not show deprecated actions", async () => {
  const markup = await renderPage("routes");

  assert.doesNotMatch(markup, /Nạp lại số liệu tuyến có sẵn/);
  assert.doesNotMatch(markup, /onclick="clearRouteData\(\)"/);
  assert.match(markup, /Xóa toàn bộ thông tin tuyến đường/);
});

test("settings page omits backend and legacy compatibility sections", async () => {
  const settings = await renderPage("settings");
  const { default: AppDialogs } = await server.ssrLoadModule(
    "/src/components/dialogs/AppDialogs.jsx",
  );
  const overlays = renderToStaticMarkup(createElement(AppDialogs, { role: "ADMIN" }));
  const runtime = await readModules("core/api", "settings");

  assert.doesNotMatch(settings, /Kết nối Backend Node\.js|Tiện ích tương thích cũ/);
  assert.doesNotMatch(settings, /s-gsUrl|gsOut|gsCode/);
  assert.match(settings, /Sao lưu \(JSON\)/);
  assert.match(settings, /grid grid-cols-1 gap-3/);
  assert.match(
    settings,
    /<\/div>\s*<\/div>\s*<div class="card mt-3">\s*<h2 class="font-bold mb-2">Dữ liệu<\/h2>/,
  );
  assert.doesNotMatch(overlays, /id="gsSrc"/);
  assert.doesNotMatch(
    runtime,
    /gsSrc|gsCode|gsOut|pullFromSheets|pushAllToSheets|pullBlack|copyGS|downloadGS/,
  );
  assert.match(runtime, /fetch\(apiUrl\(/);
});

test("incident list escapes input, collapses long narratives and limits actions by role", async () => {
  const { incidentRowsView } = await server.ssrLoadModule("/src/runtime/incidents/list.js");
  const { configureAccess } = await server.ssrLoadModule("/src/runtime/core/access.js");
  const data = {
    id: "case1",
    route: "QL1",
    datetime: "2026-05-01",
    narrative: "<img src=x>" + "a".repeat(200),
    deaths: 0,
    injured: 1,
  };
  incidentRowsView.publish({
    rows: [{ i: data, c: { code: "none", label: "test" } }],
    start: 100,
    end: 101,
    total: 101,
    page: 3,
    pages: 3,
  });
  for (const role of ["ADMIN", "GUEST", "EMPLOYEE"]) {
    configureAccess({ role });
    const markup = await renderPage("list", role);
    assert.match(markup, /max-height:4.5em;overflow:hidden/);
    assert.match(markup, /aria-expanded="false"[^>]*>Hiện thêm/);
    assert.match(markup, /&lt;img src=x&gt;/);
    assert.match(markup, /101–101 \/ 101 vụ/);
    assert.match(markup, /id="listNext" disabled/);
    assert.match(markup, /<tr><td>101<\/td>/);
    assert.equal(markup.includes(">Sửa</button>"), role === "ADMIN");
    assert.equal(markup.includes(">Xóa</button>"), role === "ADMIN");
    assert.equal(markup.includes('aria-label="Nguyên nhân do hạ tầng"'), role === "ADMIN");
  }
  incidentRowsView.publish({ rows: [], start: 0 });
  assert.match(await renderPage("list"), /Không có dữ liệu/);
  incidentRowsView.publish(null);
});

test("dashboard charts and drill table use the same filtered records without a DOM", async (t) => {
  const { S } = await server.ssrLoadModule("/src/runtime/core/state.js");
  const { F, invalidateAnalytics } = await server.ssrLoadModule(
    "/src/runtime/analytics/filters.js",
  );
  const { chartPanelView } = await server.ssrLoadModule("/src/runtime/dashboard/extended.js");
  const { drillTableView } = await server.ssrLoadModule("/src/runtime/dashboard/drill.js");
  const page = await loaders["tab-dash"]();
  const previous = { incidents: S.incidents, route: F.route, year: F.year };
  t.after(() => {
    S.incidents = previous.incidents;
    Object.assign(F, { route: previous.route, year: previous.year });
    invalidateAnalytics();
  });
  F.year = "";
  S.incidents = ["QL1", "QL2"].map((route, index) => ({
    route,
    id: String(index),
    datetime: "2026-04-04T08:00",
    office: "III.1",
    km: 10,
    m: 0,
    deaths: 1,
    injured: 0,
    level: "Nặng",
  }));
  invalidateAnalytics();
  F.route = "QL1";
  page.render();
  const first = chartPanelView.getSnapshot();
  assert.deepEqual(first.dxBar.config.data.datasets[0].data, [1]);
  assert.equal(first.dxBar.empty, false);
  assert.deepEqual(
    drillTableView.getSnapshot().shown.map((i) => i.route),
    ["QL1"],
  );
  const html = await renderPage("dash");
  for (const id of [
    "dxBar",
    "dxPie",
    "dxLine",
    "dxCombo",
    "chRoute",
    "chPeriod",
    "yoyCases",
    "yoyDeaths",
  ]) {
    assert.match(html, new RegExp('<canvas[^>]*id="' + id + '"'));
  }
  F.route = "missing";
  page.render();
  assert.equal(chartPanelView.getSnapshot().dxBar.empty, true);
  assert.equal(drillTableView.getSnapshot().shown.length, 0);
  assert.doesNotMatch(await renderPage("dash"), /<canvas[^>]*id="chRoute"/);
});

test("employee role sees incident entry while guest remains read-only", async () => {
  const runtime = await readModules(
    "core/access",
    "core/api",
    "excel/importSession",
    "excel/importIncidents",
  );
  const settings = await renderPage("settings");

  assert.match(runtime, /EMPLOYEE_HIDDEN_TABS = new Set\(\["routes", "settings"\]\)/);
  assert.match(runtime, /GUEST_HIDDEN_TABS = new Set\(\["entry", "routes", "settings"\]\)/);
  assert.match(runtime, /IS_EMPLOYEE && \["add", "bulk"\]\.includes\(body\?\.action\)/);
  assert.match(runtime, /action: "bulk", data: additions/);
  assert.match(runtime, /employeeIncidentImport = false/);
  assert.match(
    runtime,
    /Nhân viên chỉ được nhập sheet vụ TNGT, không được nhập báo cáo tháng hoặc dữ liệu tuyến/,
  );
  assert.match(settings, /<option value="GUEST">Khách<\/option>/);
  assert.match(settings, /<option value="EMPLOYEE">Nhân viên<\/option>/);
});
