import { norm } from "../core/format.js";
import { regLookup, renameRoute } from "./lookup.js";
import { importedLines } from "../excel/coordinates.js";

/* ============ DANH MỤC TUYẾN SƠ HỌA + HÌNH HỌC ============ */
// Tuyến sơ họa (tham khảo) – lý trình quy đổi tương đối theo chiều dài; số liệu chính xác nạp từ file Excel.
const ROUTES = [
  {
    code: "QL1A",
    type: "QL",
    s: 690,
    e: 1280,
    pts: [
      [16.82, 107.1],
      [16.46, 107.59],
      [16.05, 108.2],
      [15.57, 108.48],
      [15.12, 108.8],
      [14.43, 109.01],
      [13.78, 109.22],
      [13.09, 109.3],
      [12.24, 109.19],
    ],
  },
  {
    code: "QL14",
    type: "QL",
    s: 0,
    e: 620,
    pts: [
      [16.05, 108.15],
      [15.78, 107.95],
      [14.35, 108.0],
      [13.98, 108.0],
      [12.67, 108.04],
    ],
  },
  {
    code: "QL19",
    type: "QL",
    s: 0,
    e: 245,
    pts: [
      [13.78, 109.22],
      [13.95, 108.65],
      [13.98, 108.0],
    ],
  },
  {
    code: "QL24",
    type: "QL",
    s: 0,
    e: 170,
    pts: [
      [15.12, 108.8],
      [14.35, 108.0],
    ],
  },
  {
    code: "QL26",
    type: "QL",
    s: 0,
    e: 150,
    pts: [
      [12.5, 109.12],
      [12.67, 108.04],
    ],
  },
  {
    code: "Cao tốc Cam Lộ – La Sơn",
    type: "Cao tốc",
    s: 0,
    e: 98,
    pts: [
      [16.8, 107.0],
      [16.28, 107.78],
    ],
  },
  {
    code: "Cao tốc La Sơn – Túy Loan",
    type: "Cao tốc",
    s: 0,
    e: 76,
    pts: [
      [16.28, 107.78],
      [16.0, 108.12],
    ],
  },
  {
    code: "Cao tốc Đà Nẵng – Quảng Ngãi",
    type: "Cao tốc",
    s: 0,
    e: 139,
    pts: [
      [16.0, 108.12],
      [15.57, 108.45],
      [15.12, 108.79],
    ],
  },
  {
    code: "Cao tốc Quảng Ngãi – Hoài Nhơn",
    type: "Cao tốc",
    s: 0,
    e: 88,
    pts: [
      [15.1, 108.8],
      [14.45, 109.0],
    ],
  },
  {
    code: "Cao tốc Nha Trang – Cam Lâm",
    type: "Cao tốc",
    s: 0,
    e: 49,
    pts: [
      [12.24, 109.15],
      [12.0, 109.2],
    ],
  },
];
const hav = (a, b) => {
  const R = 6371,
    r = Math.PI / 180,
    dLa = (b[0] - a[0]) * r,
    dLo = (b[1] - a[1]) * r;
  const x =
    Math.sin(dLa / 2) ** 2 +
    Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};

function pointAtKm(route, kv) {
  const pts = route.pts,
    cum = [0];
  for (let i = 1; i < pts.length; i++)
    cum.push(cum[i - 1] + hav(pts[i - 1], pts[i]));
  const f = Math.min(
      1,
      Math.max(0, (kv - route.s) / (route.e - route.s || 1)),
    ),
    target = f * cum[cum.length - 1];
  for (let i = 1; i < pts.length; i++)
    if (target <= cum[i]) {
      const t = (target - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [
        pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
        pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
      ];
    }
  return pts[pts.length - 1];
}
const findRoute = (code) =>
  ROUTES.find((r) => norm(r.code) === norm(code));

function computeCoords(route, km, m, getLines = importedLines) {
  route = renameRoute(route);
  const r = findRoute(route);
  if (r) return pointAtKm(r, Number(km) + Number(m || 0) / 1000);
  // tuyến nạp từ Excel: nội suy theo lý trình nếu có điểm tọa độ
  const _rg = regLookup(route, null, Number(km) + Number(m || 0) / 1000),
    _rn = _rg ? _rg.road || _rg.route : route;
  const L = getLines().find(
    (l) =>
      (norm(l.name) === norm(route) || norm(l.name) === norm(_rn)) &&
      l.pts.length &&
      l.pts.some((p) => p.km != null),
  );
  if (L) {
    const kv = Number(km) + Number(m || 0) / 1000,
      p = L.pts.filter((x) => x.km != null).sort((a, b) => a.km - b.km);
    if (!p.length || kv < p[0].km - 2 || kv > p[p.length - 1].km + 2)
      return null;
    for (let i = 1; i < p.length; i++)
      if (kv <= p[i].km) {
        const t = (kv - p[i - 1].km) / (p[i].km - p[i - 1].km || 1);
        return [
          p[i - 1].lat + (p[i].lat - p[i - 1].lat) * t,
          p[i - 1].lng + (p[i].lng - p[i - 1].lng) * t,
        ];
      }
    return p.length ? [p[p.length - 1].lat, p[p.length - 1].lng] : null;
  }
  return null;
}

export { ROUTES, computeCoords, findRoute, pointAtKm };
