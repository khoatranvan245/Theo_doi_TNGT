import { importedLines } from "./coordinates.js";
import { norm, toast } from "../core/format.js";
import { LS, S } from "../core/state.js";
import { mk } from "../routes/lookup.js";
import { MAP_LABEL } from "../core/constants.js";
import { computeCoords } from "../routes/geometry.js";
import { patchIncident, saveInc } from "../core/persistence.js";
import { applyRegFromExcel } from "../routes/registry.js";
import { applyCompanies } from "../routes/companies.js";
import { renderAll } from "../navigation.js";

/* ============ SỐ LIỆU TUYẾN ĐƯỜNG (EXCEL) ============ */
function autoHeaderRow(aoa) {
  const KW =
    /ten (tuyen|cao toc|quoc lo|duong|thong tin|doan)|ly trinh|^km\b|toa do|chieu dai|don vi|van phong|loai duong|^stt$|vi do|kinh do/;
  let best = 0,
    bs = -1;
  for (let r = 0; r < Math.min(30, aoa.length); r++) {
    const row = aoa[r] || [];
    let txt = 0,
      kw = 0;
    row.forEach((c) => {
      const s = String(c ?? "").trim();
      if (s === "" || (!isNaN(+s) && s !== "")) return;
      txt++;
      if (KW.test(norm(s).replace(/\s+/g, " "))) kw++;
    });
    const sc = txt + kw * 4;
    if (sc > bs) {
      bs = sc;
      best = r;
    }
  }
  return best;
}

function autoMap(headers) {
  const H = headers.map((h) => norm(String(h ?? "").replace(/\s+/g, " ")));
  const find = (...tests) => {
    for (const t of tests) {
      const i = H.findIndex((h) => h && (typeof t === "function" ? t(h) : t.test(h)));
      if (i >= 0) return String(i);
    }
    return "";
  };
  const xy = (axis, end) => (h) => {
    const ax =
      new RegExp("(^|[^a-z])" + axis + "([^a-z]|$)").test(h) &&
      /toa do|^[xy]\b|[xy] (dau|cuoi|1|2)|(dau|cuoi|1|2) [xy]/.test(h);
    const isEnd = /cuoi|(^|[^0-9])2([^0-9]|$)/.test(h),
      isStart = /dau|(^|[^0-9])1([^0-9]|$)/.test(h);
    return ax && (end ? isEnd : isStart || !isEnd);
  };
  const desc = find(
    /^ten thong tin tuyen/,
    /^ten (doan|doan tuyen)( |$)/,
    /^(doan tuyen|ten doan)/,
  );
  return {
    name:
      find(
        /^ten (cao toc|quoc lo|tuyen|duong)( |\/|$)/,
        /^(ten )?(tuyen|duong|quoc lo)/,
        /ten tuyen|ten duong|ma tuyen|so hieu/,
      ) || desc,
    desc,
    label: desc,
    unit: find(/^don vi nhap lieu/, /^don vi( quan ly| nhap)?( \(.*\))?$/),
    kmStart: find(
      /^ly trinh (diem )?dau( \(\*\))?$/,
      /^ly trinh dau/,
      /ly trinh dau|km dau|tu km|km bat dau/,
      /^diem dau/,
    ),
    kmEnd: find(
      /^ly trinh (diem )?cuoi( \(\*\))?$/,
      /^ly trinh cuoi/,
      /ly trinh cuoi|km cuoi|den km|km ket thuc/,
      /^diem cuoi/,
    ),
    km: find(/^(ly trinh|km)$/),
    lng: find(/^toa do diem dau x/, xy("x", false), /kinh do( dau)?$|longitude|^lng$|^long$/),
    lat: find(/^toa do diem dau y/, xy("y", false), /vi do( dau)?$|latitude|^lat$/),
    lngEnd: find(/^toa do diem cuoi x/, xy("x", true), /kinh do (cuoi|2)|lng ?end|long ?end|lng2/),
    latEnd: find(/^toa do diem cuoi y/, xy("y", true), /vi do (cuoi|2)|lat ?end|lat2/),
    len: find(/^chieu dai thuc te \(km\)/, /^chieu dai( \(km\))?( |$)/),
    rtype: find(/^loai duong( \(\*\))?$/),
    office: find(/van phong|don vi quan ly|dia phan quan ly|phong qldb|vp qldb/),
    mgmt: find(/hinh thuc|phuong thuc quan ly|loai quan ly|tuyen quan ly|doi tuong quan ly/),
    project: find(/ten du an|du an|nha dau tu|doanh nghiep/),
  };
}
/** Kế thừa ánh xạ cột từ sheet cùng mẫu đã có (so khớp theo tên cột, không phụ thuộc thứ tự cột) */
function siblingMap(sh) {
  const nh = hdrOf(sh),
    res = {};
  let best = null,
    bs = 0;
  S.routeSheets.forEach((o) => {
    if (o === sh) return;
    const oh = hdrOf(o),
      A = new Set(oh.filter(Boolean)),
      B = nh.filter(Boolean);
    if (!A.size || !B.length) return;
    const r = B.filter((x) => A.has(x)).length / Math.max(1, Math.min(A.size, B.length));
    if (r >= 0.85 && r > bs) {
      bs = r;
      best = o;
    }
  });
  if (!best) return res;
  const m = S.routeMap[mk(best)] || {},
    oh = hdrOf(best);
  Object.keys(m).forEach((key) => {
    const c = m[key];
    if (c === "" || c === undefined || c === null) return;
    const h = oh[+c];
    if (!h) return;
    let occ = 0;
    for (let x = 0; x <= +c; x++) if (oh[x] === h) occ++;
    let seen = 0,
      j = -1;
    for (let x = 0; x < nh.length; x++)
      if (nh[x] === h && ++seen === occ) {
        j = x;
        break;
      }
    if (j >= 0) res[key] = String(j);
  });
  return res;
}
/** Bổ sung các cột chưa được ánh xạ (không ghi đè lựa chọn có sẵn): ưu tiên theo sheet cùng mẫu, sau đó tự nhận theo tên cột */
function completeMap(sh) {
  const k = mk(sh),
    cur = Object.assign({}, S.routeMap[k] || {}),
    auto = autoMap((sh.aoa[sh.headerRow] || []).map(String)),
    sib = siblingMap(sh);
  let changed = false;
  new Set([...Object.keys(auto), ...Object.keys(sib)]).forEach((key) => {
    if (cur[key] !== undefined && cur[key] !== "" && cur[key] !== null) return;
    const v = sib[key] !== undefined && sib[key] !== "" ? sib[key] : auto[key];
    if (v !== "" && v !== undefined) {
      cur[key] = v;
      changed = true;
    }
  });
  S.routeMap[k] = cur;
  return changed;
}

function mapSummary(sh) {
  const m = S.routeMap[mk(sh)] || {},
    hdr = (sh.aoa[sh.headerRow] || []).map(String);
  const ok = Object.keys(MAP_LABEL)
    .filter((k) => m[k] !== undefined && m[k] !== "" && m[k] !== null)
    .map((k) => `${MAP_LABEL[k]} ← “${String(hdr[+m[k]] || "").slice(0, 40)}”`);
  const miss = ["name", "kmStart", "kmEnd"]
    .filter((k) => m[k] === undefined || m[k] === "" || m[k] === null)
    .map((k) => MAP_LABEL[k]);
  return { ok, miss };
}
/** Tự nhận Văn phòng từ tên file hoặc nội dung file (ví dụ VP_3.xlsx, “Văn phòng QLĐB III.3”) */
function detectOffice(fn, aoas) {
  const f = String(fn || ""),
    m1 = f.match(/III[\s._-]*([1-4])(?!\d)/i) || f.match(/(?:^|[^a-zA-Z])VP[\s._-]*([1-4])(?!\d)/i);
  if (m1) return "III." + m1[1];
  const cnt = {};
  (aoas || []).forEach((aoa) =>
    aoa.slice(0, 80).forEach((r) =>
      r.forEach((c) => {
        const m = String(c ?? "").match(/III[\s.]*([1-4])(?!\d)/);
        if (m) cnt["III." + m[1]] = (cnt["III." + m[1]] || 0) + 1;
      }),
    ),
  );
  const ks = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
  return ks[0] || "";
}
/** Bổ sung tọa độ cho các vụ TNGT còn thiếu, dựa trên số liệu tuyến vừa nạp (không ghi đè tọa độ đã có) */
function refreshIncidentCoords(patches, matches = () => true) {
  let n = 0, lines;
  const getLines = () => (lines ??= importedLines());
  S.incidents.forEach((i) => {
    if (i.kmUnknown || (+i.lat && +i.lng) || !matches(i)) return;
    const p = computeCoords(i.route, i.km, i.m, getLines);
    if (p) {
      const coords = { lat: +p[0].toFixed(6), lng: +p[1].toFixed(6) };
      if (patches) patchIncident(patches, i, coords);
      else Object.assign(i, coords);
      n++;
    }
  });
  if (n && !patches) saveInc();
  return n;
}

function autoRemap(si) {
  const sh = S.routeSheets[si];
  if (!sh) return;
  S.routeMap[mk(sh)] = {};
  completeMap(sh);
  LS.set("tngt_routemap", S.routeMap);
  const rg = applyRegFromExcel(true) || { n: 0, fl: 0 };
  applyCompanies();
  const nc = refreshIncidentCoords();
  renderAll();
  toast(
    `Đã nhận diện lại cột: thêm ${rg.n} đoạn vào danh mục tuyến${nc ? `, bổ sung tọa độ cho ${nc} vụ TNGT` : ""}`,
  );
}

const hdrOf = (sh) =>
  (sh.aoa[sh.headerRow] || []).map((c) => norm(String(c ?? "").replace(/\s+/g, " ")));

export {
  autoHeaderRow,
  autoMap,
  autoRemap,
  completeMap,
  detectOffice,
  hdrOf,
  mapSummary,
  refreshIncidentCoords,
};
