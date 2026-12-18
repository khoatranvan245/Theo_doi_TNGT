import { groupOf, projName, routeInfo } from "../routes/lookup.js";
import { LEVELS } from "../core/constants.js";
import { cs, norm, pad } from "../core/format.js";
import { F, filtered } from "../analytics/filters.js";

/* ============ DASHBOARD TƯƠNG TÁC: biểu đồ cột / đường / tròn / kết hợp, lọc chéo khi bấm vào biểu đồ, xem chi tiết từng nhóm ============ */
const DXS = {
  gran: "auto",
  metric: "cases",
  barDim: "office",
  pieDim: "level",
  compare: true,
  catDim: "level",
  limit: 15,
  sort: "time",
  q: "",
};
const DXF = { dims: {}, bucket: null }; // lọc chéo: dims[tên chiều] = tập giá trị đang chọn; bucket = các khoảng thời gian đang chọn
const DXC = {
  barRows: [],
  pieRows: [],
  timeRows: [],
  drill: [],
  chips: [],
};
const METRIC_LABEL = {
  cases: "Số vụ TNGT",
  deaths: "Số người chết",
  injured: "Số người bị thương",
};
const WEEKDAYS = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];
const HOURBANDS = [
  "00–03h",
  "04–07h",
  "08–11h",
  "12–15h",
  "16–19h",
  "20–23h",
  "Không rõ giờ",
];
const NA_LABEL = "(Chưa ghi nhận)",
  CAUSE_CANON = {};
const DX_PALETTE = [
  "#1e3a8a",
  "#0f766e",
  "#c2410c",
  "#7c3aed",
  "#be123c",
  "#0369a1",
  "#4d7c0f",
  "#a16207",
  "#9d174d",
  "#334155",
  "#0e7490",
  "#6d28d9",
];
const DX_LV = ["#16a34a", "#ca8a04", "#ea580c", "#b91c1c", "#64748b"];
const DIMS = {
  office: {
    label: "Văn phòng QLĐB",
    vals: (i) => [i.office || "Chưa xác định"],
    long: false,
  },
  route: {
    label: "Tuyến đường",
    vals: (i) => [routeInfo(i).route || "Chưa xác định"],
    long: true,
  },
  level: {
    label: "Mức độ nghiêm trọng",
    vals: (i) => [i.level || "Chưa phân loại"],
    order: [...LEVELS, "Chưa phân loại"],
  },
  cause: {
    label: "Nguyên nhân",
    vals: (i) => {
      const t = cs(i.cause).replace(/\s+/g, " ");
      if (!t) return [NA_LABEL];
      const k = norm(t);
      return [
        CAUSE_CANON[k] ||
          (CAUSE_CANON[k] = t.length > 50 ? t.slice(0, 50) + "…" : t),
      ];
    },
    long: true,
  },
  vehicle: {
    label: "Loại phương tiện (một vụ có thể tính nhiều loại)",
    vals: (i) => {
      const a = [
        ...new Set(
          String(i.vehicles || "")
            .split(/[,;\/+]|\s+và\s+/i)
            .map((s) => s.trim().replace(/\s+/g, " "))
            .filter(Boolean)
            .map((s) => s.charAt(0).toUpperCase() + s.slice(1)),
        ),
      ];
      return a.length ? a : [NA_LABEL];
    },
    long: true,
  },
  hour: {
    label: "Khung giờ",
    vals: (i) => {
      const t = String(i.datetime || "");
      if (t.length < 16 || t.slice(11, 16) === "00:00")
        return ["Không rõ giờ"];
      return [HOURBANDS[Math.min(5, Math.floor(+t.slice(11, 13) / 4))]];
    },
    order: HOURBANDS,
  },
  weekday: {
    label: "Thứ trong tuần",
    vals: (i) => {
      const t = String(i.datetime || ""),
        d = new Date(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10));
      return [WEEKDAYS[(d.getDay() + 6) % 7]];
    },
    order: WEEKDAYS,
  },
  mgmt: {
    label: "Nhóm / đơn vị quản lý tuyến",
    vals: (i) => {
      const g = groupOf(i);
      return [
        g === "A"
          ? "Nhóm A – VP QLĐB trực tiếp"
          : g === "B"
            ? "BOT/DNDA: " + projName(i)
            : "Chưa phân loại",
      ];
    },
    long: true,
  },
  infra: {
    label: "Yếu tố hạ tầng",
    vals: (i) => [
      i.infraCause === "yes"
        ? "Có – do hạ tầng"
        : i.infraCause === "no"
          ? "Không do hạ tầng"
          : "Chưa xác định",
    ],
  },
};
const dxMv = (r) => r[DXS.metric] || 0;
const lcf = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const ymdS = (d) =>
  d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const dxColor = (dim, label, idx) => {
  if (dim === "level") {
    const k = LEVELS.indexOf(label);
    return DX_LV[k < 0 ? 4 : k];
  }
  if (
    /^(\(Chưa ghi nhận\)|Khác|Không rõ giờ|Chưa xác định|Chưa phân loại)/.test(
      label,
    )
  )
    return "#94a3b8";
  if (dim === "mgmt")
    return label.startsWith("Nhóm A")
      ? "#15803d"
      : [
          "#c2410c",
          "#ea580c",
          "#9a3412",
          "#fb923c",
          "#7c2d12",
          "#f97316",
        ][idx % 6];
  return DX_PALETTE[idx % DX_PALETTE.length];
};
/* ---- áp dụng lọc chéo ---- */
function applyDF(l, skip) {
  const ks = Object.keys(DXF.dims).filter(
      (k) => k !== skip && DXF.dims[k].size,
    ),
    b =
      skip !== "bucket" && DXF.bucket && DXF.bucket.keys.size
        ? DXF.bucket
        : null;
  if (!ks.length && !b) return l;
  return l.filter((i) => {
    for (const k of ks) {
      if (!DIMS[k].vals(i).some((v) => DXF.dims[k].has(v))) return false;
    }
    return !b || b.keys.has(bucketKey(i, b.gran));
  });
}
const dashList = () => applyDF(filtered());
/* ---- khoảng thời gian ---- */
function bucketKey(i, g) {
  const d = String(i.datetime || "").slice(0, 10);
  if (g === "day") return d;
  if (g === "month") return d.slice(0, 7);
  if (g === "quarter")
    return (
      d.slice(0, 4) + "-Q" + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1)
    );
  const dt = new Date(
    +d.slice(0, 4),
    +d.slice(5, 7) - 1,
    +d.slice(8, 10),
  );
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return ymdS(dt);
}

function bucketLabel(k, g) {
  if (g === "day") return k.slice(8, 10) + "/" + k.slice(5, 7);
  if (g === "week") return "Tuần " + k.slice(8, 10) + "/" + k.slice(5, 7);
  if (g === "month") return "T" + +k.slice(5, 7) + "/" + k.slice(0, 4);
  return k.slice(5) + "/" + k.slice(0, 4);
}

function nextBucket(k, g) {
  if (g === "day" || g === "week") {
    const d = new Date(
      +k.slice(0, 4),
      +k.slice(5, 7) - 1,
      +k.slice(8, 10) + (g === "day" ? 1 : 7),
    );
    return ymdS(d);
  }
  if (g === "month") {
    const y = +k.slice(0, 4),
      m = +k.slice(5, 7);
    return m >= 12 ? y + 1 + "-01" : y + "-" + pad(m + 1);
  }
  const y = +k.slice(0, 4),
    q = +k.slice(6, 7);
  return q >= 4 ? y + 1 + "-Q1" : y + "-Q" + (q + 1);
}

function dashSpan(list) {
  const now = new Date();
  let from = F.from,
    to = F.to;
  if (!from && !to && !F.period && F.year) {
    from = F.year + "-01-01";
    to = +F.year === now.getFullYear() ? ymdS(now) : F.year + "-12-31";
  }
  const ds = list.map((i) => String(i.datetime).slice(0, 10)).sort();
  if (!from) from = ds[0] || ymdS(now);
  if (!to) to = ds.length ? ds[ds.length - 1] : ymdS(now);
  if (to < from) to = from;
  return { from, to };
}
const autoGran = (sp) => {
  const days = (new Date(sp.to) - new Date(sp.from)) / 864e5 + 1;
  return days <= 62
    ? "day"
    : days <= 210
      ? "week"
      : days <= 800
        ? "month"
        : "quarter";
};

function dxRows(list, dim, topN) {
  const D = DIMS[dim],
    m = new Map();
  list.forEach((i) =>
    D.vals(i).forEach((v) => {
      let e = m.get(v);
      if (!e) {
        e = {
          label: v,
          cases: 0,
          deaths: 0,
          injured: 0,
          deathCases: 0,
          routes: {},
        };
        m.set(v, e);
      }
      e.cases++;
      e.deaths += i.deaths;
      e.injured += i.injured;
      if (i.deaths > 0) e.deathCases++;
      e.routes[i.route] = (e.routes[i.route] || 0) + 1;
    }),
  );
  let rows = [...m.values()];
  if (D.order)
    rows.sort((a, b) => {
      const x = D.order.indexOf(a.label),
        y = D.order.indexOf(b.label);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
    });
  else
    rows.sort(
      (a, b) =>
        dxMv(b) - dxMv(a) ||
        b.cases - a.cases ||
        a.label.localeCompare(b.label, "vi"),
    );
  if (topN && rows.length > topN && !D.order) {
    const rest = rows.slice(topN - 1),
      o = {
        label: `Khác (${rest.length} nhóm)`,
        other: true,
        otherSet: new Set(rest.map((r) => r.label)),
        cases: 0,
        deaths: 0,
        injured: 0,
        deathCases: 0,
        routes: {},
      };
    rest.forEach((r) => {
      o.cases += r.cases;
      o.deaths += r.deaths;
      o.injured += r.injured;
      o.deathCases += r.deathCases;
      Object.keys(r.routes).forEach(
        (k) => (o.routes[k] = (o.routes[k] || 0) + r.routes[k]),
      );
    });
    rows = rows.slice(0, topN - 1).concat([o]);
  }
  return rows;
}

function dxTimeRows(list, g, span) {
  const m = new Map(),
    z = (key) => ({
      key,
      cases: 0,
      deaths: 0,
      injured: 0,
      deathCases: 0,
      routes: {},
    });
  list.forEach((i) => {
    const k = bucketKey(i, g);
    let e = m.get(k);
    if (!e) {
      e = z(k);
      m.set(k, e);
    }
    e.cases++;
    e.deaths += i.deaths;
    e.injured += i.injured;
    if (i.deaths > 0) e.deathCases++;
    e.routes[i.route] = (e.routes[i.route] || 0) + 1;
  });
  const keys = [];
  let k = bucketKey({ datetime: span.from + "T00:00" }, g);
  const last = bucketKey({ datetime: span.to + "T00:00" }, g);
  let n = 0;
  while (k <= last && n < 600) {
    keys.push(k);
    k = nextBucket(k, g);
    n++;
  }
  m.forEach((e, key) => {
    if (!keys.includes(key)) keys.push(key);
  });
  keys.sort();
  return keys.map((key) => {
    const e = m.get(key) || z(key);
    e.label = bucketLabel(key, g);
    return e;
  });
}
const topRoute = (r) => {
  const k = Object.keys(r.routes || {}).sort(
    (a, b) => r.routes[b] - r.routes[a],
  )[0];
  return k ? `${k} (${r.routes[k]} vụ)` : "";
};

function rowTip(r, total) {
  const L = [
    `${METRIC_LABEL[DXS.metric]}: ${dxMv(r)}${total ? ` (${((dxMv(r) / total) * 100).toFixed(1)}%)` : ""}`,
    `Số vụ: ${r.cases} · vụ có người chết: ${r.deathCases}`,
    `Chết: ${r.deaths} · Bị thương: ${r.injured}`,
  ];
  if (r.cases)
    L.push(`Chết / 100 vụ: ${((r.deaths / r.cases) * 100).toFixed(1)}`);
  const t = topRoute(r);
  if (t) return L.concat([`Tuyến nhiều vụ nhất: ${t}`]);
  return L;
}

export {
  DIMS,
  DXC,
  DXF,
  DXS,
  METRIC_LABEL,
  applyDF,
  autoGran,
  bucketLabel,
  dashList,
  dashSpan,
  dxColor,
  dxMv,
  dxRows,
  dxTimeRows,
  lcf,
  rowTip,
  topRoute,
  ymdS,
};
