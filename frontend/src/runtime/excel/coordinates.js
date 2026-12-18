import { S, connection, excelStore } from "../core/state.js";
import { isExcluded, mk, renameRoute } from "../routes/lookup.js";
import { norm } from "../core/format.js";

const num = (v) => {
  const n = parseFloat(
    String(v)
      .replace(",", ".")
      .replace(/[^\d.\-]/g, ""),
  );
  return isNaN(n) ? null : n;
};
const okLL = (la, lo) =>
  la != null && lo != null && la > 6 && la < 24 && lo > 101 && lo < 112;
/** Dựng danh sách tuyến (đa tuyến, mỗi tuyến một dãy điểm) từ các sheet đã chọn cột */
function importedLines() {
  const lines = {};
  S.routeSheets.forEach((sh) => {
    const m = S.routeMap[mk(sh)];
    if (!m || m.name === "" || m.name === undefined) return;
    const g = (k) => (m[k] !== "" && m[k] !== undefined ? m[k] : null);
    sh.aoa.slice(sh.headerRow + 1).forEach((r) => {
      const nm = renameRoute(String(r[m.name] ?? "").trim());
      if (!nm || isExcluded(nm)) return;
      const L = (lines[nm] = lines[nm] || {
        name: nm,
        pts: [],
        segs: [],
        sheet: sh.name,
      });
      const kc = g("km") ?? g("kmStart");
      const kv = kc !== null ? kmCellVal(r[kc]) : null;
      if (g("lat") !== null && g("lng") !== null) {
        const la = num(r[g("lat")]),
          lo = num(r[g("lng")]);
        if (okLL(la, lo)) L.pts.push({ lat: la, lng: lo, km: kv });
        if (g("latEnd") !== null && g("lngEnd") !== null) {
          const la2 = num(r[g("latEnd")]),
            lo2 = num(r[g("lngEnd")]);
          if (okLL(la, lo) && okLL(la2, lo2)) {
            const lab =
              g("label") !== null ? String(r[g("label")] ?? "") : nm;
            L.segs.push({
              p: [
                [la, lo],
                [la2, lo2],
              ],
              label: lab,
              k1: kv,
              k2: g("kmEnd") !== null ? kmCellVal(r[g("kmEnd")]) : null,
              bot:
                /bot|ppp|nha dau tu/.test(norm(lab)) ||
                (g("unit") !== null &&
                  /doanh nghiep|du an/.test(
                    norm(String(r[g("unit")] ?? "")),
                  )),
            });
          }
        }
      }
    });
  });
  return Object.values(lines)
    .filter((l) => l.pts.length || l.segs.length)
    .map((l) => {
      if (l.pts.some((p) => p.km != null))
        l.pts.sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9));
      return l;
    });
}

function importedRouteNames() {
  if (connection.connected && !excelStore.has("sheets")) {
    return excelStore.routeNames().map(renameRoute)
      .filter(n => n && n.length < 60 && !isExcluded(n));
  }
  const s = new Set();
  S.routeSheets.forEach((sh) => {
    const m = S.routeMap[mk(sh)];
    if (!m || m.name === "" || m.name === undefined) return;
    sh.aoa.slice(sh.headerRow + 1).forEach((r) => {
      const n = renameRoute(String(r[m.name] ?? "").trim());
      if (n && n.length < 60 && !isExcluded(n)) s.add(n);
    });
  });
  return [...s];
}

/** Lý trình: Km1205+500, 1205+500, Km 1205, 1205.5 (km thập phân) hoặc tách 2 cột Km và m */
function parseKmCell(v, mv) {
  const blank = (x) =>
    x === undefined || x === null || String(x).trim() === "";
  let km = null,
    m = null;
  if (typeof v === "number" && isFinite(v)) {
    km = Math.floor(v);
    const fr = v - km;
    if (fr > 1e-9) m = Math.round(fr * 1000);
  } else if (!blank(v)) {
    const t = String(v).replace(/\s+/g, "").replace(/,/g, ".");
    let x;
    if ((x = t.match(/^(?:km)?(\d+)\+(\d+(?:\.\d+)?)/i))) {
      km = +x[1];
      m = Math.round(+x[2]);
    } else if ((x = t.match(/^(?:km)?(\d+\.\d+)$/i))) {
      const val = parseFloat(x[1]);
      km = Math.floor(val);
      m = Math.round((val - km) * 1000);
    } else if ((x = t.match(/^(?:km)?(\d+)/i))) {
      km = +x[1];
    }
  }
  if (km === null) return { ok: false };
  if (m === null && !blank(mv)) {
    const mm = parseFloat(
      String(mv)
        .replace(/\s+/g, "")
        .replace(/,/g, ".")
        .replace(/[^\d.\-]/g, ""),
    );
    if (isFinite(mm)) m = Math.round(mm);
  }
  if (m === null) m = 0;
  if (m >= 1000) {
    km += Math.floor(m / 1000);
    m = m % 1000;
  }
  if (km < 0 || km > 3500 || m < 0) return { ok: false };
  return { ok: true, km, m };
}
const kmCellVal = (v) => {
  const p = parseKmCell(v, "");
  return p.ok ? +(p.km + p.m / 1000).toFixed(6) : null;
};

export { importedLines, importedRouteNames, kmCellVal, num, okLL, parseKmCell };
