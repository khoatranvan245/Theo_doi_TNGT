import { createView } from "../core/view.js";
import { routeFixFormView } from "../core/feedback.js";
import { $, kmVal, norm, rk, toast } from "../core/format.js";
import { isJunkRoute, regLookup, renameRoute } from "./lookup.js";
import { S } from "../core/state.js";
import { MG_B, OFFICES, normMg } from "../core/constants.js";
import { saveRouteSettings } from "../core/shared.js";
import { patchIncident, saveRouteEdit } from "../core/persistence.js";
import { applyCompanies } from "./companies.js";
import { renderAll } from "../navigation.js";

let RFIX = { items: [] };
const rsTokens = (s) =>
  norm(String(s || ""))
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
/** Các vụ chưa khớp Danh mục tuyến, gộp theo (Văn phòng, tên tuyến) */
function routeIssues() {
  const known = new Set(
      S.routeReg
        .flatMap((r) => [rk(renameRoute(r.road || "")), rk(renameRoute(r.route))])
        .filter(Boolean),
    ),
    m = new Map();
  S.incidents.forEach((i) => {
    if (i.demo) return;
    if (regLookup(i.route, i.office, kmVal(i))) return;
    if (known.has(rk(renameRoute(i.route))) && normMg(i.mgmt)) return;
    const key = (i.office || "") + "|" + i.route;
    let e = m.get(key);
    if (!e) {
      e = {
        office: i.office || "",
        route: i.route,
        n: 0,
        kmMin: 1e9,
        kmMax: -1,
        type: known.has(rk(renameRoute(i.route))) ? "km" : "name",
      };
      m.set(key, e);
    }
    e.n++;
    const k = kmVal(i);
    if (!isNaN(k)) {
      if (k < e.kmMin) e.kmMin = k;
      if (k > e.kmMax) e.kmMax = k;
    }
  });
  return [...m.values()].sort((a, b) => b.n - a.n);
}
/** Gợi ý tuyến trong danh mục: khớp từ khóa và chữ viết tắt (ĐN = Đà Nẵng, QN = Quảng Ngãi, HHV = Hầm Hải Vân…) */
function routeSuggest(raw, office) {
  const t = rsTokens(raw);
  if (!t.length) return [];
  const cands = new Map();
  S.routeReg.forEach((r) =>
    [r.route, r.road].forEach((n) => {
      if (n && !isJunkRoute(n)) {
        const k = (r.office || "") + "|" + n;
        if (!cands.has(k)) cands.set(k, { name: n, office: r.office || "", reg: r });
      }
    }),
  );
  const out = [];
  cands.forEach((c) => {
    const w = rsTokens(c.name);
    let sc = 0;
    t.forEach((x) => {
      if (x.length >= 2 && !["cao", "toc", "ct", "ql"].includes(x) && w.includes(x)) sc += 2;
    });
    t.forEach((x) => {
      if (x.length >= 2 && x.length <= 4 && !w.includes(x)) {
        let hit = false;
        for (let a = 0; a < w.length && !hit; a++)
          for (let len = 2; len <= 4 && a + len <= w.length; len++)
            if (
              w
                .slice(a, a + len)
                .map((z) => z[0])
                .join("") === x
            ) {
              hit = true;
              break;
            }
        if (hit) sc += 3;
      }
    });
    if (sc > 0 && (w[0] === "ct" || w.includes("cao")) && (t.includes("cao") || t.includes("ct")))
      sc += 1;
    if (sc > 0 && c.office === office) sc += 1;
    if (sc > 0) out.push({ name: c.name, office: c.office, score: sc, reg: c.reg });
  });
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}

function rfSegments(it) {
  const n = norm(it.route),
    mid = (it.kmMin + it.kmMax) / 2;
  return S.routeReg
    .filter(
      (r) =>
        (r.office || "") === it.office &&
        (norm(renameRoute(r.road || "")) === norm(renameRoute(it.route)) ||
          norm(renameRoute(r.route)) === norm(renameRoute(it.route))),
    )
    .map((r) => ({
      reg: r,
      d: r.kmFrom == null ? 1e9 : Math.abs((r.kmFrom + r.kmTo) / 2 - mid),
    }))
    .sort((a, b) => a.d - b.d)
    .map((x) => ({
      name: x.reg.route,
      office: x.reg.office,
      reg: x.reg,
    }));
}

function openRouteFix() {
  const is = routeIssues();
  RFIX.items = is;
  const all = S.routeReg
    .map((r, i) => ({ r, i }))
    .filter((x) => x.r.main !== false && !isJunkRoute(x.r.route));
  const sugOf = (it) =>
    (it.type === "km" ? rfSegments(it) : routeSuggest(it.route, it.office)).map((x) => ({
      i: S.routeReg.indexOf(x.reg),
      score: x.score || 0,
      r: x.reg,
    }));
  routeFixFormView.publish({ is, all, sugOf });
}

function closeRouteFix() {
  routeFixFormView.publish(null);
}

function rfApply(it, reg, patches) {
  let n = 0;
  S.incidents.forEach((i) => {
    if (i.demo || (i.office || "") !== it.office || i.route !== it.route) return;
    if (regLookup(i.route, i.office, kmVal(i))) return;
    patchIncident(patches, i, { route: reg.route, mgmt: normMg(reg.mgmt) || "" });
    if (reg.office) patchIncident(patches, i, { office: reg.office });
    if (normMg(reg.mgmt) === MG_B && reg.project) patchIncident(patches, i, { project: reg.project });
    n++;
  });
  S.settings.routeFix = S.settings.routeFix || {};
  S.settings.routeFix[rk(it.route) + "|" + it.office] = {
    route: reg.route,
    office: reg.office || it.office,
    mgmt: normMg(reg.mgmt) || "",
    project: normMg(reg.mgmt) === MG_B ? reg.project || "" : "",
  };
  return n;
}

async function commitFixes(patches) {
  applyCompanies(S.routeReg, false);
  try {
    const pending = Promise.all([saveRouteEdit(patches), saveRouteSettings()]);
    renderAll();
    openRouteFix();
    await pending;
    return true;
  } catch {
    return false;
  }
}

async function applyRouteFix(k) {
  const it = RFIX.items[k],
    sel = $("rf_" + k);
  if (!it || !sel || sel.value === "") {
    toast("Hãy chọn tuyến trong danh mục");
    return;
  }
  const reg = S.routeReg[+sel.value];
  if (!reg) return;
  const patches = new Map();
  const n = rfApply(it, reg, patches);
  if (!(await commitFixes(patches))) return;
  toast(`Đã gán “${it.route}” → “${reg.route}” cho ${n} vụ; các lần nhập sau tự nhận`);
}

async function applySureSuggestions() {
  const patches = new Map();
  let n = 0,
    v = 0;
  RFIX.items.forEach((it) => {
    if (it.type !== "name" || isJunkRoute(it.route)) return;
    const sg = routeSuggest(it.route, it.office);
    if (sg.length && sg[0].score >= 6 && (sg.length === 1 || sg[0].score - sg[1].score >= 3)) {
      n += rfApply(it, sg[0].reg, patches);
      v++;
    }
  });
  if (!v) {
    toast("Không có đề xuất nào đủ chắc chắn – hãy chọn tay từng tuyến");
    return;
  }
  if (!(await commitFixes(patches))) return;
  toast(`Đã gán ${v} tên tuyến (${n} vụ)`);
}
/** Các lần nhập sau: tự gán theo quy tắc đã chọn */
export const bannerView = createView();
function renderRouteFixBanner() {
  const is = routeIssues(),
    empty = OFFICES.filter(
      (o) =>
        S.incidents.some((i) => !i.demo && i.office === o) &&
        !S.routeReg.some((r) => r.office === o),
    );
  if (!is.length && !empty.length) {
    bannerView.publish(null);
    return;
  }
  const nInc = is.reduce((s, x) => s + x.n, 0);
  bannerView.publish({ is, nInc, empty });
}

export { applyRouteFix, applySureSuggestions, closeRouteFix, openRouteFix, renderRouteFixBanner };
