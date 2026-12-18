import assert from "node:assert/strict";
import test from "node:test";
import { createAnalyticsCache } from "../src/runtime/analytics/analyticsCache.js";

function setup(dates) {
  const state = {
    incidents: dates.map(date => ({ datetime: new Date(date).toISOString(), deaths: 1 })),
    routeReg: [],
    settings: { cfg: { months: 12 } },
  };
  const filters = {
    route: "", office: "", group: "", project: "",
    year: "2026", period: "", from: "", to: "",
  };
  const cache = createAnalyticsCache(state, filters, {
    select: () => state.incidents.slice(),
    classify: (rows, cfg, ref, from) =>
      rows.filter(i => new Date(i.datetime) >= from && new Date(i.datetime) <= ref),
    alerts: (rows, now, duration) => rows.map(i => {
      const age = now - Date.parse(i.datetime);
      if (age < 0 || age > 2 * duration) return "outside";
      return age <= duration ? "current" : "previous";
    }),
    groups: (rows, spots, start) => ({
      spots,
      deaths: rows.reduce((total, i) => total + i.deaths, 0),
      last30: rows.filter(i => Date.parse(i.datetime) >= start).length,
    }),
  });
  return { cache, state, filters };
}

test("only filters relevant to each calculation split the cache", () => {
  const { cache, filters } = setup([Date.now()]);
  const rows = cache.filtered(), stats = cache.groupStats();
  const spots = cache.currentSpots(), alerts = cache.currentAlerts();
  assert.equal(stats.spots, spots);
  assert.equal(cache.filtered(), rows);
  assert.ok(Object.isFrozen(rows));
  filters.group = "B";
  filters.project = "BOT";
  assert.equal(cache.groupStats(), stats);
  assert.notEqual(cache.currentSpots(), spots);
  assert.notEqual(cache.currentAlerts(), alerts);
  filters.group = filters.project = "";
  filters.year = "2025";
  assert.notEqual(cache.filtered(), rows);
  assert.notEqual(cache.groupStats(), stats);
  assert.equal(cache.currentSpots(), spots);
  assert.equal(cache.currentAlerts(), alerts);
  filters.route = "QL1";
  assert.notEqual(cache.currentSpots(), spots);
  filters.route = "";
  filters.year = "2026";
  assert.equal(cache.filtered(), rows);
});

test("old filter combinations are evicted and recent ones retained", () => {
  const { cache, filters } = setup([]);
  const oldest = cache.filtered();
  filters.route = "recent";
  const recent = cache.filtered();
  for (let i = 0; i < 20; i++) {
    filters.route = String(i);
    cache.filtered();
    filters.route = "recent";
    assert.equal(cache.filtered(), recent);
  }
  filters.route = "";
  assert.notEqual(cache.filtered(), oldest);
});

test("edits, rollbacks, imports, registry and criteria changes invalidate analytics", () => {
  const { cache, state } = setup([Date.now()]);
  const original = cache.groupStats();
  state.incidents[0].deaths = 5;
  cache.invalidateAnalytics();
  assert.equal(cache.groupStats().deaths, 5);
  state.incidents[0].deaths = 1;
  cache.invalidateAnalytics();
  assert.deepEqual(cache.groupStats(), original);
  const alerts = cache.currentAlerts();
  state.routeReg = [{}];
  assert.notEqual(cache.currentAlerts(), alerts);
  const spots = cache.currentSpots();
  state.settings.cfg = { months: 6 };
  assert.notEqual(cache.currentSpots(), spots);
  state.incidents = [];
  assert.equal(cache.groupStats().deaths, 0);
  assert.deepEqual(cache.currentSpots(), []);
});

test("rolling windows cross exact inclusive boundaries without a write or reload", t => {
  let now = +new Date(2026, 6, 10, 12);
  t.mock.method(Date, "now", () => now);
  const day = 86400000;
  const { cache } = setup([now + 1, now - 30 * day, now - 60 * day, new Date(2025, 6, 10, 12)]);
  assert.deepEqual(cache.currentAlerts(), ["outside", "current", "previous", "outside"]);
  const stats = cache.groupStats();
  assert.equal(stats.last30, 2);
  assert.equal(stats.spots[0].datetime, new Date(now - 30 * day).toISOString());
  assert.equal(stats.spots.length, 3);
  now++;
  assert.deepEqual(cache.currentAlerts(), ["current", "previous", "outside", "outside"]);
  assert.equal(cache.groupStats().last30, 1);
  const spots = cache.currentSpots();
  assert.equal(spots.length, 3);
  assert.equal(spots[0].datetime, new Date(now).toISOString());
  now += 1000;
  assert.equal(cache.currentSpots(), spots);
});
