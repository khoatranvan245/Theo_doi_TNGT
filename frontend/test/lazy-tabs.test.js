import assert from "node:assert/strict";
import test from "node:test";
import { S } from "../src/runtime/core/state.js";
import { assets } from "../src/runtime/core/libraries.js";
import { F, invalidateAnalytics } from "../src/runtime/analytics/filters.js";
import { incidentRowsView, renderList, renderListPage } from "../src/runtime/incidents/list.js";
import { activatePage, configureNavigation, preparePage, renderAll, renderFilteredTab, resolveTab, show, visibleTabs } from "../src/runtime/navigation.js";
import { createAssetLoader } from "../src/runtime/core/assetLoader.js";

test("only requested libraries load, concurrent calls share assets and failed files retry", async t => {
  const assets = [];
  t.after(() => { delete globalThis.document; });
  globalThis.document = {
    createElement: () => ({ dataset: {}, remove() { this.removed = true; } }),
    head: { appendChild: element => assets.push(element) },
  };
  const loader = createAssetLoader();
  assert.equal(assets.length, 0);
  const map = loader.loadLibrary("map");
  const [css, script] = assets;
  assert.match(css.href, /leaflet.*css$/);
  assert.match(script.src, /leaflet.*js$/);
  css.onload();
  script.onerror();
  await assert.rejects(map, /leaflet/);
  const retry = loader.loadLibrary("map");
  assert.equal(assets[2].src, script.src);
  assets[2].onload();
  await retry;
  const exports = Promise.all([loader.loadLibrary("excel"), loader.loadLibrary("excel")]);
  assert.equal(assets.length, 4);
  assert.match(assets[3].src, /xlsx/);
  assets[3].onload();
  await exports;
  loader.dispose();
  assert.ok(assets.every(asset => asset.removed));
});


test("pagination keeps absolute row numbers, clamps after deletion and resets on filters", t => {
  const elements = {};
  const $ = id => elements[id] ??= { value: "" };
  $("listPageSize").value = "50";
  globalThis.document = { getElementById: $ };
  const previous = { ...F };
  t.after(() => { delete globalThis.document; Object.assign(F, previous); });
  F.year = "";
  S.incidents = Array.from({ length: 101 }, (_, id) => ({
    id, narrative: "Test", datetime: "2024-01-01", route: "QL1", km: id, deaths: 0, injured: 0,
  }));
  renderList();
  const snapshot=incidentRowsView.getSnapshot;
  assert.equal(snapshot().total,101);
  assert.equal(snapshot().rows.length, 50);
  assert.equal(snapshot().page,1);
  renderListPage(3);
  assert.equal(snapshot().start,100);
  assert.equal(snapshot().rows.length,1);
  assert.equal(snapshot().page,snapshot().pages);
  S.incidents.pop();
  invalidateAnalytics();
  renderList();
  assert.equal(snapshot().page, 2);
  assert.deepEqual([snapshot().start,snapshot().end,snapshot().total],[50,100,100]);
  F.route = "QL1";
  renderList();
  assert.equal(snapshot().page, 1);
  renderListPage(2);
  $("listSearch").value = "no results";
  renderList();
  assert.equal(snapshot().page, 1);
  assert.equal(snapshot().rows.length,0);
  assert.equal(snapshot().pages,1);
});

test("paths, legacy links and direct access respect the same role rules as the menu", () => {
  assert.equal(visibleTabs("ADMIN").length, 12);
  assert.equal(visibleTabs("EMPLOYEE").length, 10);
  assert.equal(visibleTabs("GUEST").length, 9);
  for (const role of ["ADMIN", "EMPLOYEE", "GUEST"]) {
    assert.equal(resolveTab(role, "/help", ""), "help");
  }
  assert.equal(resolveTab("ADMIN", "/", "#map"), "map");
  assert.equal(resolveTab("EMPLOYEE", "/entry/", ""), "entry");
  assert.equal(resolveTab("GUEST", "/entry", ""), "dash");
  assert.equal(resolveTab("EMPLOYEE", "/", "#settings"), "dash");
  assert.equal(resolveTab("ADMIN", "/list", "#map"), "list");
  assert.equal(resolveTab("ADMIN", "/unknown", ""), "dash");
});

test("only the active view renders and opening a form waits for mounting", async t => {
  const calls = [];
  const element = { classList: { add() {}, remove() {}, toggle() {} } };
  globalThis.document = { getElementById: () => element };
  globalThis.location = { pathname: "/list" };
  const controller = new AbortController();
  t.after(() => {
    controller.abort();
    delete globalThis.document;
    delete globalThis.location;
  });
  configureNavigation("EMPLOYEE", path => calls.push(path), controller.signal);
  S.incidents = [];
  t.mock.method(assets, "loadLibrary", async name => calls.push(name));
  const open = async id => {
    const page = await preparePage(id, async () => ({ render: () => calls.push(id) }), Promise.resolve());
    activatePage(id, page);
  };
  renderAll();
  await open("list");
  renderFilteredTab();
  await open("alert");
  renderAll();
  await open("compare");
  assert.deepEqual(calls, ["list", "list", "alert", "alert", "charts", "compare"]);
  assert.equal(await show("settings"), false);

  const edit = show("entry");
  assert.equal(calls.at(-1), "/entry");
  activatePage("entry", {});
  assert.equal(await edit, true);
  const stale = show("compare");
  await open("alert");
  assert.equal(await stale, false);
  assert.equal(calls.at(-1), "alert");
});

test("a failed map library does not activate the page", async t => {
  t.mock.method(globalThis, "setTimeout", () => 0);
  t.mock.method(assets, "loadLibrary", async () => { throw new Error("offline"); });
  globalThis.document = { getElementById: () => ({ classList: { remove() {}, add() {} } }) };
  t.after(() => { delete globalThis.document; });
  const { excelStore } = await import("../src/runtime/core/state.js");
  t.mock.method(excelStore, "load", async () => {});
  await assert.rejects(preparePage("map", async () => ({}), Promise.resolve()), /Không tải/);
});
