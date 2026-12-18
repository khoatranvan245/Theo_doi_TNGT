const maxViews = 8;
const thirtyDays = 30 * 86400000;
const allGroups = { noGroup: true, noProject: true };

// A view contains references to the original incidents, never a persisted copy.
export function createAnalyticsCache(state, filters, calculations) {
  const views = new Map();
  let incidents, registry, criteria, timestamps;

  function invalidateAnalytics() {
    views.clear();
    timestamps = undefined;
    incidents = state.incidents;
    registry = state.routeReg;
    criteria = state.settings.cfg;
  }

  function view(options) {
    if (incidents !== state.incidents || registry !== state.routeReg ||
        criteria !== state.settings.cfg) invalidateAnalytics();
    const { route, office, group, project, year, period, from, to } = filters;
    const key = JSON.stringify([
      route, office, options.noGroup ? "" : group, options.noProject ? "" : project,
      ...(options.noDate ? ["", "", "", ""] : [year, period, from, to]),
    ]);
    let entry = views.get(key);
    if (entry) {
      views.delete(key);
    } else {
      entry = { rows: Object.freeze(calculations.select(options)) };
      if (views.size >= maxViews) views.delete(views.keys().next().value);
    }
    views.set(key, entry);
    return entry;
  }

  // Count incidents strictly before a boundary. A rolling window changes
  // only when a boundary crosses an incident, including future-dated entries.
  function before(time) {
    timestamps ??= incidents.map(i => Date.parse(i.datetime))
      .filter(Number.isFinite).sort((a, b) => a - b);
    let low = 0, high = timestamps.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (timestamps[mid] < time) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  function spotsFor(entry, now) {
    const from = new Date(now);
    from.setMonth(from.getMonth() - (criteria.months || 12));
    const start = before(+from), end = before(now + 1);
    if (entry.spots?.start !== start || entry.spots.end !== end) {
      const result = calculations.classify(entry.rows, criteria, new Date(now), from);
      entry.spots = { start, end, result };
    }
    return entry.spots.result;
  }

  function currentAlerts() {
    const entry = view({ noDate: true });
    const now = Date.now();
    const key = [before(now - 2 * thirtyDays), before(now - thirtyDays), before(now + 1)].join("/");
    if (entry.alerts?.key !== key) {
      entry.alerts = { key, result: calculations.alerts(entry.rows, now, thirtyDays) };
    }
    return entry.alerts.result;
  }

  function groupStats() {
    const entry = view(allGroups);
    const now = Date.now();
    const spots = spotsFor(view({ ...allGroups, noDate: true }), now);
    const start = before(now - thirtyDays);
    if (entry.groups?.start !== start || entry.groups.spots !== spots) {
      const result = calculations.groups(entry.rows, spots, now - thirtyDays);
      entry.groups = { start, spots, result };
    }
    return entry.groups.result;
  }

  return {
    filtered: (options = {}) => view(options).rows,
    currentSpots: () => spotsFor(view({ noDate: true }), Date.now()),
    currentAlerts,
    groupStats,
    invalidateAnalytics,
  };
}
