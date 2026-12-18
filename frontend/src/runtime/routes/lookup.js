import { kmVal, norm, rk } from "../core/format.js";
import { S } from "../core/state.js";
import { MG_B, MG_D, MG_U, normMg } from "../core/constants.js";

const regKey = (r) =>
  [
    norm(r.route),
    r.office || "",
    r.kmFrom ?? "",
    r.kmTo ?? "",
    r.label || "",
  ].join("|");
const markEdited = (r) => {
  if (!r.edited && r.src) {
    r.origKey = regKey(r);
    r.edited = true;
  }
};
const mk = (sh) => sh.key || sh.name;
/* Tên tuyến hiển thị: đổi tên và loại bỏ một số tuyến theo yêu cầu */
const renameRoute = (s) =>
  String(s ?? "")
    .replace(
      /^Hầm Hải Vân\s*-\s*Đường Tạ Quang Bửu/i,
      "Đường Tạ Quang Bửu",
    )
    .replace(/^QL\.\s*Hồ Chí Minh/i, "Đường Hồ Chí Minh")
    .replace(/^QL\.\s*Trường Sơn Đông/i, "Đường Trường Sơn Đông");
const EXCLUDED_ROUTES = [
  "Hầm Hải Vân - Đường công vụ phía Bắc",
  "Hầm Hải Vân - Đường vào hầm thông gió",
  "Hầm Hải Vân - Đường công vụ phía Nam",
  "Hầm Hải Vân - Đường lên bể chữa cháy",
].map((x) => norm(x));
const isExcluded = (s) =>
  EXCLUDED_ROUTES.includes(
    norm(
      String(s ?? "")
        .replace(/\s+/g, " ")
        .trim(),
    ),
  );
const REGNK = new WeakMap();

function regNK(r) {
  let k = REGNK.get(r);
  if (!k || k.r !== r.route || k.d !== r.road) {
    k = {
      r: r.route,
      d: r.road,
      a: norm(renameRoute(r.route)),
      b: norm(renameRoute(r.road || "")),
    };
    REGNK.set(r, k);
  }
  return k;
}

let registry, indexSize, byName;

function invalidateRouteIndex() {
  registry = byName = undefined;
}

function regLookup(route, office, km) {
  if (registry !== S.routeReg || indexSize !== S.routeReg.length) {
    registry = S.routeReg;
    indexSize = registry.length;
    byName = new Map();
    for (const r of registry) {
      const { a, b } = regNK(r);
      for (const key of a === b ? [a] : [a, b]) {
        if (!byName.has(key)) byName.set(key, []);
        byName.get(key).push(r);
      }
    }
  }
  let c = byName.get(norm(renameRoute(route))) || [];
  if (!c.length) return null;
  const co = c.filter((r) => !r.office || r.office === office);
  if (co.length) c = co;
  if (km != null && !isNaN(km)) {
    const rg = c
      .filter((r) => r.kmFrom != null && r.kmTo != null)
      .map((r) => ({
        r,
        lo: Math.min(r.kmFrom, r.kmTo),
        hi: Math.max(r.kmFrom, r.kmTo),
      }));
    const inr = rg
      .filter((x) => km >= x.lo - 1e-9 && km <= x.hi + 1e-9)
      .sort((a, b) => a.hi - a.lo - (b.hi - b.lo));
    if (inr.length) return inr[0].r;
    const near = rg
      .map((x) => ({ r: x.r, d: km < x.lo ? x.lo - km : km - x.hi }))
      .filter((x) => x.d <= 2 && x.r.main !== false)
      .sort((a, b) => a.d - b.d);
    if (near.length) return near[0].r;
    return c.find((r) => r.kmFrom == null || r.kmTo == null) || null;
  }
  return c[0];
}
const routeOf = (i) => {
  const r = regLookup(i.route, i.office, kmVal(i));
  return r ? r.route : i.route;
};

function mgOf(i) {
  const m = normMg(i.mgmt);
  if (m) return m;
  const r = regLookup(i.route, i.office, kmVal(i));
  const m2 = r ? normMg(r.mgmt) : "";
  return m2 || MG_U;
}

function projOf(i) {
  return (
    i.project ||
    (regLookup(i.route, i.office, kmVal(i)) || {}).project ||
    ""
  );
}

/** Tên tuyến theo chuẩn của bảng “A. Tổng hợp TNGT theo tên các tuyến đường”: dùng chung cho mọi bảng, biểu đồ, cảnh báo ở Tổng quan */
const routeInfo = (i) => {
  const reg = regLookup(i.route, i.office, kmVal(i));
  return {
    office: i.office || "Chưa xác định",
    route: reg ? reg.route : i.route,
    reg,
  };
};
const groupOf = (i) => {
  const m = mgOf(i);
  return m === MG_D ? "A" : m === MG_B ? "B" : "U";
};

function mgText(i) {
  const g = groupOf(i);
  return g === "B"
    ? "BOT / DNDA – " + projName(i)
    : g === "A"
      ? "Trực tiếp – VP QLĐB " + (i.office || "")
      : "Chưa phân loại";
}
/* ============ ĐỐI CHIẾU TÊN TUYẾN: đưa các tên tuyến trong dữ liệu vụ TNGT về đúng tuyến trong Danh mục tuyến (số liệu tuyến) ============ */
const isJunkRoute = (s) => {
  const t = String(s ?? "").trim();
  return (
    !t ||
    /^[\(\[]?\s*\d+\s*[\)\]]?$/.test(t) ||
    /^(tt|stt|stt\.|no\.?|tuyến|tuyen)$/i.test(t)
  );
};
const projName = (i) => projOf(i) || "(chưa rõ DNDA)";

function applyRouteFixRules(list) {
  const R = S.settings.routeFix;
  if (!R) return;
  list.forEach((i) => {
    const r = R[rk(i.route) + "|" + (i.office || "")];
    if (r && !regLookup(i.route, i.office, kmVal(i))) {
      i.route = r.route;
      i.office = r.office || i.office;
      i.mgmt = r.mgmt || i.mgmt;
      if (r.project) i.project = r.project;
    }
  });
}

export {
  applyRouteFixRules,
  groupOf,
  invalidateRouteIndex,
  isExcluded,
  isJunkRoute,
  markEdited,
  mgOf,
  mgText,
  mk,
  projName,
  projOf,
  regKey,
  regLookup,
  renameRoute,
  routeInfo,
  routeOf,
};
