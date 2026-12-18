import { S } from "../core/state.js";
import { BD_LABEL, PT_LABEL } from "../core/constants.js";
import { kmVal } from "../core/format.js";
import { groupOf, projOf } from "../routes/lookup.js";

/* ============ PHÂN TÍCH ============ */
/* ---- Phân loại theo Điều 14 Thông tư 41/2024/TT-BGTVT ---- */
const NON_INFRA_CAUSES = ["Do người điều khiển", "Do phương tiện"];
const infraDefect = (i) =>
  i.infraCause === "yes" ||
  (!!i.atgt && i.atgt !== "Đầy đủ") ||
  i.roadCondition === "Hư hỏng";
/** Vụ được đưa vào phân loại: loại các vụ đã xác định không phải do kết cấu hạ tầng (khoản 3 Điều 14) */
const countsForSpot = (i, c = S.settings.cfg) =>
  i.infraCause === "no"
    ? false
    : i.infraCause === "yes"
      ? true
      : !(c.excludeNonInfra && NON_INFRA_CAUSES.includes(i.cause));
const isTN = (i) => i.deaths > 0 || i.injured > 0;

function summarize(route, items, cfg) {
  const cases = items.length,
    tn = items.filter(isTN).length,
    deathCases = items.filter((i) => i.deaths > 0).length;
  const injOnly = items.filter(
      (i) => i.deaths === 0 && i.injured > 0,
    ).length,
    collisions = items.filter((i) => !isTN(i)).length;
  const deaths = items.reduce((s, i) => s + i.deaths, 0),
    injured = items.reduce((s, i) => s + i.injured, 0),
    defect = items.some(infraDefect);
  const bd = [],
    pt = [];
  if (deathCases >= cfg.bdDeathCases)
    bd.push(
      `${cfg.bdDeathCases} vụ TNGT đều có người chết (điểm a khoản 1)`,
    );
  if (tn >= cfg.bdTotal && deathCases >= cfg.bdTotalDeath)
    bd.push(
      `${cfg.bdTotal} vụ TNGT trở lên, trong đó có ${cfg.bdTotalDeath} vụ có người chết (điểm b khoản 1)`,
    );
  if (tn >= cfg.bdInjOnly && deathCases === 0)
    bd.push(
      `${cfg.bdInjOnly} vụ TNGT trở lên nhưng chỉ có người bị thương (điểm c khoản 1)`,
    );
  if (collisions >= cfg.ptCollision)
    pt.push(`${cfg.ptCollision} vụ va chạm trở lên (điểm a khoản 2)`);
  if (deathCases >= cfg.ptDeath)
    pt.push(
      `có ít nhất ${cfg.ptDeath} vụ TNGT có người chết (điểm a khoản 2)`,
    );
  if (
    cfg.ptInjMin > 0 &&
    injOnly >= cfg.ptInjMin &&
    injOnly < cfg.bdInjOnly
  )
    pt.push(
      `${injOnly} vụ TNGT (ít hơn ${cfg.bdInjOnly}) chỉ có người bị thương (điểm a khoản 2)`,
    );
  if (cfg.ptInfra && defect)
    pt.push(
      "có yếu tố hạ tầng / tổ chức giao thông gây mất ATGT (điểm b khoản 2)",
    );
  const type = bd.length ? BD_LABEL : pt.length ? PT_LABEL : "",
    rules = bd.length ? bd : pt;
  const score =
      deaths * 5 +
      injured * 2 +
      tn * 3 +
      collisions +
      (type === BD_LABEL ? 5 : 0),
    kms = items.map(kmVal);
  let alert =
    score >= 25 ? "Rất cao" : score >= 14 ? "Cao" : "Trung bình";
  if (type === BD_LABEL && alert === "Trung bình") alert = "Cao";
  return {
    route,
    type,
    cases,
    tn,
    deathCases,
    injOnly,
    collisions,
    deaths,
    injured,
    score,
    rules,
    defect,
    kmFrom: Math.min(...kms),
    kmTo: Math.max(...kms),
    alert,
    items,
    ids: items.map((i) => i.id),
    office: items[0].office,
    causes: items.map((i) => i.cause),
  };
}
/** Quét dữ liệu TNGT N tháng gần nhất trên từng đoạn tuyến (cửa sổ trượt 500 m hoặc 1.000 m) */
function classifyBlackSpots(list, cfg, ref, from) {
  const L = cfg.segLen === 0.5 ? 0.5 : 1;
  const win = list.filter((i) => {
    if (i.kmUnknown || !countsForSpot(i, cfg)) return false;
    const d = new Date(i.datetime);
    return d >= from && d <= ref;
  });
  const by = {};
  win.forEach((i) => {
    const g = groupOf(i),
      k =
        (i.office || "") +
        "|" +
        i.route +
        "|" +
        g +
        "|" +
        (g === "B" ? projOf(i) : "");
    (by[k] = by[k] || []).push(i);
  });
  const out = [],
    used = new Set();
  Object.keys(by).forEach((k) => {
    const arr = by[k].slice().sort((a, b) => kmVal(a) - kmVal(b)),
      route = arr[0].route;
    const cands = arr
      .map((a) => {
        const k0 = kmVal(a);
        const sm = summarize(
          route,
          arr.filter(
            (b) => kmVal(b) >= k0 - 1e-9 && kmVal(b) <= k0 + L + 1e-9,
          ),
          cfg,
        );
        sm.grp = groupOf(a);
        sm.project = sm.grp === "B" ? projOf(a) : "";
        return sm;
      })
      .filter((c) => c.type)
      .sort(
        (a, b) =>
          (b.type === BD_LABEL) - (a.type === BD_LABEL) ||
          b.score - a.score,
      );
    cands.forEach((c) => {
      if (c.ids.some((id) => used.has(id))) return;
      c.ids.forEach((id) => used.add(id));
      out.push(c);
    });
  });
  return out.sort(
    (a, b) =>
      (b.type === BD_LABEL) - (a.type === BD_LABEL) || b.score - a.score,
  );
}
/** Các vụ trong N tháng gần nhất đã được xác định không phải do kết cấu hạ tầng (không đưa vào phân loại) */
function excludedIncidents(list, cfg = S.settings.cfg) {
  const from = new Date();
  from.setMonth(from.getMonth() - (cfg.months || 12));
  return list.filter(
    (i) =>
      !i.kmUnknown &&
      !countsForSpot(i, cfg) &&
      new Date(i.datetime) >= from,
  );
}

export { classifyBlackSpots, countsForSpot, excludedIncidents };
