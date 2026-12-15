import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("BOT worksheet titles are unique and valid for Excel", async () => {
  const runtime = await readFile(
    new URL("../public/scripts/runtime.js", import.meta.url),
    "utf8",
  );
  const titles = [...runtime.matchAll(/\["(BOT-DNDA [^"]+)",/g)].map(m => m[1]);
  assert.equal(titles.length, 3);
  assert.equal(new Set(titles.map(title => title.toLowerCase())).size, titles.length);
  for (const title of titles) {
    assert.ok(title.length <= 31, title);
    assert.doesNotMatch(title, /[:\\/?*\[\]]/);
  }
});

test("injury threshold has one editable source and a derived upper limit", async () => {
  const markup = await readFile(
    new URL("../src/components/tabs/markup/settings.html", import.meta.url),
    "utf8",
  );
  assert.equal([...markup.matchAll(/id="s-bdInjOnly"/g)].length, 1);
  assert.match(markup, /<output [^>]*for="s-bdInjOnly"/);
});

test("every tab has a dedicated React page component", async () => {
  const registry = await readFile(
    new URL("../src/components/tabs/TabPages.jsx", import.meta.url),
    "utf8",
  );
  const pages = [
    ["tab-dash", "dashboard"],
    ["tab-map", "map"],
    ["tab-entry", "incident-entry"],
    ["tab-list", "incident-list"],
    ["tab-black", "blackspots"],
    ["tab-compare", "period-comparison"],
    ["tab-alert", "alerts"],
    ["tab-routes", "route-data"],
    ["tab-monthly", "monthly-report"],
    ["tab-report", "reports"],
    ["tab-settings", "settings"],
  ];

  assert.equal([...registry.matchAll(/"tab-[^"]+"\s*:/g)].length, pages.length);
  for (const [id, file] of pages) {
    assert.match(registry, new RegExp(`"${id}"\\s*:`), `${id} must be registered`);
    const markup = await readFile(
      new URL(`../src/components/tabs/markup/${file}.html`, import.meta.url),
      "utf8",
    );
    assert.ok(markup.trim(), `${file} page markup must not be empty`);
  }

  const runtime = await readFile(
    new URL("../public/scripts/runtime.js", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(runtime, /\["guide",\s*"Hướng dẫn"\]/);
});

test("route data page does not show deprecated actions", async () => {
  const markup = await readFile(
    new URL("../src/components/tabs/markup/route-data.html", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(markup, /Nạp lại số liệu tuyến có sẵn/);
  assert.doesNotMatch(markup, /onclick="clearRouteData\(\)"/);
  assert.match(markup, /Xóa toàn bộ thông tin tuyến đường/);
});

test("settings page omits backend and legacy compatibility sections", async () => {
  const settings = await readFile(
    new URL("../src/components/tabs/markup/settings.html", import.meta.url),
    "utf8",
  );
  const overlays = await readFile(
    new URL("../src/components/markup/overlays.html", import.meta.url),
    "utf8",
  );
  const runtime = await readFile(
    new URL("../public/scripts/runtime.js", import.meta.url),
    "utf8",
  );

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
  assert.match(runtime, /window\.TNGT_API_URL/);
});

test("incident list collapses long narratives with an expand toggle", async () => {
  const runtime = await readFile(
    new URL("../public/scripts/runtime.js", import.meta.url),
    "utf8",
  );

  assert.match(runtime, /expandableNarrative = narrative\.length > 180/);
  assert.match(runtime, /max-height:4\.5em;overflow:hidden;/);
  assert.match(runtime, /function toggleListNarrative\(button\)/);
  assert.match(runtime, /button\.textContent = expanded \? "Thu gọn" : "Hiện thêm"/);
});

test("employee role sees incident entry while guest remains read-only", async () => {
  const runtime = await readFile(
    new URL("../public/scripts/runtime.js", import.meta.url),
    "utf8",
  );
  const settings = await readFile(
    new URL("../src/components/tabs/markup/settings.html", import.meta.url),
    "utf8",
  );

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
