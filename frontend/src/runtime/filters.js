import { createView } from "./core/view.js";
import { S } from "./core/state.js";
import { ROUTES } from "./routes/geometry.js";
import { importedRouteNames } from "./excel/coordinates.js";
import { F } from "./analytics/filters.js";
import { reportLabelOf } from "./core/format.js";
import { allProjects } from "./analytics/groups.js";

function allRouteNames() {
  const s = new Set(S.routeReg.length ? [] : ROUTES.map((r) => r.code));
  S.routeReg.forEach((r) => {
    if (r.route) s.add(r.route);
    if (r.road) s.add(r.road);
  });
  S.incidents.forEach((i) => s.add(i.route));
  importedRouteNames().forEach((n) => s.add(n));
  return [...s].sort((a, b) => a.localeCompare(b, "vi"));
}

export const filterOptions = createView({ names: [], projects: [], ps: {}, years: [] });
export const activeFilters = createView({ filters: { ...F }, count: 0 });
export function populateFilters() {
  const ps = {};
  const years = new Set([String(new Date().getFullYear())]);
  for (const i of S.incidents) {
    if (i.period) ps[i.period] = reportLabelOf(i);
    if (i.datetime) years.add(String(i.datetime).slice(0, 4));
  }
  for (const r of S.reports) ps[r.start] = r.label;
  filterOptions.publish({
    demo: S.incidents.some((i) => i.demo),
    names: allRouteNames(),
    projects: allProjects(),
    ps,
    years: [...years].sort().reverse(),
  });
}
