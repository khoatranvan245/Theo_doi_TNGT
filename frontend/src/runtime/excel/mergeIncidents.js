import { S } from "../core/state.js";
import { commitShared } from "../core/shared.js";
import { applyRouteFixRules, renameRoute } from "../routes/lookup.js";
import { fmtDT, fmtKm, norm } from "../core/format.js";
import { IS_EMPLOYEE } from "../core/access.js";
import { suggestLevel } from "../incidents/kind.js";

/* ============ GỘP DỮ LIỆU KHI NẠP FILE EXCEL: thêm mới – giữ bản cũ nếu trùng – chỉ bổ sung ô còn trống ============ */
const dupPolicy = () => (S.settings.dupPolicy === "update" ? "update" : "keep");

async function setDupPolicy(v) {
  const policy = v === "update" ? "update" : "keep";
  if (policy !== S.settings.dupPolicy) {
    await commitShared({ settings: { ...S.settings, dupPolicy: policy } });
  }
  document.querySelectorAll(".dupSel").forEach((e) => (e.value = S.settings.dupPolicy));
}
/** Khóa nhận diện một vụ TNGT: thời gian (đến phút) + tuyến + lý trình */
const incKey = (i) =>
  [
    String(i.datetime || "").slice(0, 16),
    norm(renameRoute(i.route)),
    Math.round(+i.km || 0),
    Math.round(+i.m || 0),
  ].join("|");
const isBlank = (v) =>
  v === undefined || v === null || v === "" || (typeof v === "number" && isNaN(v));
const NOFILL = new Set([
  "id",
  "createdAt",
  "datetime",
  "route",
  "km",
  "m",
  "deaths",
  "injured",
  "infraCause",
  "demo",
  "src",
]);
/** Bổ sung vào bản ghi cũ `o` những trường còn trống mà bản mới `n` có; không ghi đè giá trị đã có */
function fillBlank(o, n) {
  let c = 0;
  Object.keys(n).forEach((k) => {
    if (NOFILL.has(k)) return;
    const nv = n[k];
    if (isBlank(nv)) return;
    if (k === "lat" || k === "lng") {
      if (!+nv) return;
      if (!+o[k]) {
        o[k] = nv;
        c++;
      }
      return;
    }
    if (typeof nv === "number" && nv === 0) return;
    if (isBlank(o[k])) {
      o[k] = nv;
      c++;
    }
  });
  return c;
}
/** Gộp danh sách vụ mới vào S.incidents: vụ chưa có → thêm; vụ trùng → giữ bản cũ (chỉ bổ sung ô trống) */
function mergeIncidents(list) {
  // An explicit choice for this row takes precedence over a saved mapping.
  applyRouteFixRules(list.filter((item) => !item._assignedRoute));
  for (const item of list) delete item._assignedRoute;
  const idx = new Map();
  S.incidents.forEach((o) => {
    if (o.demo) return;
    const k = incKey(o);
    if (!idx.has(k)) idx.set(k, []);
    idx.get(k).push(o);
  });
  const used = new Set(),
    res = { added: [], dup: 0, filled: 0, conflicts: [] },
    updateDuplicates = !IS_EMPLOYEE && dupPolicy() === "update";
  list.forEach((n) => {
    const c = idx.get(incKey(n)) || [];
    const o =
      c.find((x) => !used.has(x) && x.deaths === n.deaths && x.injured === n.injured) ||
      c.find((x) => !used.has(x));
    if (!o) {
      res.added.push(n);
      return;
    }
    used.add(o);
    res.dup++;
    if (o.deaths !== n.deaths || o.injured !== n.injured) {
      res.conflicts.push({
        when: fmtDT(n.datetime),
        where: n.route + " " + fmtKm(n.km, n.m),
        old: `chết ${o.deaths}, thương ${o.injured}`,
        nw: `chết ${n.deaths}, thương ${n.injured}`,
        act: updateDuplicates ? "đã cập nhật theo file mới" : "giữ số liệu cũ",
      });
      if (updateDuplicates) {
        o.deaths = n.deaths;
        o.injured = n.injured;
        o.level = n.level || suggestLevel(o.deaths, o.injured);
      }
    }
    if (!IS_EMPLOYEE && fillBlank(o, n)) res.filled++;
  });
  res.added.forEach((n) => S.incidents.push(n));
  return res;
}
export { dupPolicy, incKey, mergeIncidents, setDupPolicy };
