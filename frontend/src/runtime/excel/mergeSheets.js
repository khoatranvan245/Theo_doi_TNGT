import { completeMap, hdrOf } from "./routeMapping.js";
import { norm } from "../core/format.js";
import { S } from "../core/state.js";
import { mk } from "../routes/lookup.js";

/* ---- Số liệu tuyến (sheet Excel): gộp theo dòng ---- */
function findMergeTarget(sh) {
  const h = hdrOf(sh).filter(Boolean);
  if (!h.length) return null;
  let best = null,
    bs = 0;
  S.routeSheets.forEach((o) => {
    if ((o.office || "") !== (sh.office || "")) return;
    const oh = new Set(hdrOf(o).filter(Boolean));
    if (!oh.size) return;
    const r =
        h.filter((x) => oh.has(x)).length /
        Math.max(1, Math.min(h.length, oh.size)),
      same = o.key === sh.key || norm(o.name) === norm(sh.name);
    if (((same && r >= 0.6) || r >= 0.85) && r > bs) {
      bs = r;
      best = o;
    }
  });
  return best;
}

function cleanRouteRows(sheet) {
  // Mẫu VP1 có dòng đánh số cột (1), (2), ... với (5) ở cột tên tuyến.
  sheet.aoa = sheet.aoa.filter((row, i) =>
    i <= sheet.headerRow || row.some(cell => {
      const value = String(cell ?? "").trim();
      return value !== "" && !/^\(\s*\d+\s*\)$/.test(value);
    }),
  );
}
/** Nạp một sheet số liệu tuyến: nếu đã có sheet cùng cấu trúc thì gộp (thêm dòng mới, giữ dòng cũ, bổ sung ô trống, thêm cột mới), nếu chưa có thì thêm sheet mới */
function mergeRouteSheet(sh) {
  cleanRouteRows(sh);
  const t = findMergeTarget(sh),
    rep = {
      sheet: sh.name,
      file: sh.file,
      rows: Math.max(0, sh.aoa.length - sh.headerRow - 1),
      added: 0,
      filled: 0,
      dup: 0,
      newCols: 0,
      into: null,
    };
  if (!t) {
    if (S.routeSheets.some((s) => mk(s) === mk(sh)))
      sh.key = sh.key + "#" + Date.now().toString(36);
    S.routeSheets.push(sh);
    S.routeMap[mk(sh)] = {};
    completeMap(sh);
    rep.sheetObj = sh;
    rep.added = rep.rows;
    return rep;
  }
  cleanRouteRows(t);
  const ohRaw = t.aoa[t.headerRow] || (t.aoa[t.headerRow] = []),
    nhRaw = sh.aoa[sh.headerRow] || [],
    oh = hdrOf(t),
    nh = hdrOf(sh),
    colMap = [],
    occ = {};
  nh.forEach((h, j) => {
    if (!h) {
      colMap[j] = -1;
      return;
    }
    occ[h] = (occ[h] || 0) + 1;
    let k = -1,
      seen = 0;
    for (let x = 0; x < oh.length; x++)
      if (oh[x] === h && ++seen === occ[h]) {
        k = x;
        break;
      }
    if (k < 0) {
      k = ohRaw.length;
      ohRaw.push(nhRaw[j]);
      oh.push(h);
      rep.newCols++;
      t.aoa.forEach((r) => {
        while (r.length < ohRaw.length) r.push("");
      });
    }
    colMap[j] = k;
  });
  completeMap(t);
  const m = S.routeMap[mk(t)] || {},
    idc = ["name", "desc", "kmStart", "kmEnd", "km", "lat", "lng"]
      .map((k) => m[k])
      .filter((v) => v !== "" && v !== undefined && v !== null)
      .map(Number)
      .filter((n) => !isNaN(n));
  const cell = (v) => norm(String(v ?? "").replace(/\s+/g, " ")),
    idOf = (r) => {
      const k = (
        idc.length ? idc.map((c) => cell(r[c])) : r.map(cell)
      ).join("|");
      return k.replace(/\|/g, "") === "" ? "" : k;
    };
  const idx = new Map();
  t.aoa.slice(t.headerRow + 1).forEach((r) => {
    const k = idOf(r);
    if (!idx.has(k)) idx.set(k, []);
    idx.get(k).push(r);
  });
  const used = new Set();
  sh.aoa.slice(sh.headerRow + 1).forEach((r) => {
    const row = new Array(ohRaw.length).fill("");
    r.forEach((v, j) => {
      if (colMap[j] >= 0) row[colMap[j]] = v;
    });
    if (row.every((v) => String(v ?? "").trim() === "")) return;
    const k = idOf(row);
    if (
      k !== "" &&
      ((t.deleted && t.deleted.includes(k)) ||
        (t.superseded && t.superseded.includes(k)))
    ) {
      rep.dup++;
      return;
    }
    const c = k === "" ? [] : idx.get(k) || [],
      o = c.find((x) => !used.has(x));
    if (o) {
      used.add(o);
      rep.dup++;
      let f = 0;
      row.forEach((v, x) => {
        if (
          String(v ?? "").trim() !== "" &&
          String(o[x] ?? "").trim() === ""
        ) {
          o[x] = v;
          f++;
        }
      });
      if (f) rep.filled++;
    } else {
      t.aoa.push(row);
      used.add(row);
      if (k !== "") {
        if (!idx.has(k)) idx.set(k, []);
        idx.get(k).push(row);
      }
      rep.added++;
    }
  });
  if (t.src === "preload") t.src = "user";
  t.merged = true;
  t.files = [...new Set([...(t.files || [t.file]), sh.file])];
  if (!t.office && sh.office) t.office = sh.office;
  rep.into = t.name + " (" + t.file + ")";
  rep.sheetObj = t;
  return rep;
}

export { findMergeTarget, mergeRouteSheet };
