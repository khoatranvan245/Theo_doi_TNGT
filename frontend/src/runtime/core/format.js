/* ============ TIỆN ÍCH ============ */
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
const norm = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
const pad = (n) => String(n).padStart(2, "0");
const kmVal = (i) => Number(i.km) + Number(i.m || 0) / 1000;
const fmtKm = (km, m) =>
  "Km" + km + "+" + String(m || 0).padStart(3, "0");
const fmtKmV = (v) => {
  const k = Math.floor(v + 1e-9);
  return fmtKm(k, Math.round((v - k) * 1000));
};
const fmtDT = (s) => {
  const d = new Date(s);
  return isNaN(d)
    ? s
    : `${pad(d.getHours())}h${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};
const fmtD = (d) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const uid = () =>
  "TN" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.add("hidden"), 3200);
}

const rk = (s) =>
  norm(String(s ?? ""))
    .replace(/quoc lo/g, "ql")
    .replace(/[^a-z0-9]/g, "");
const cs = (v) =>
  v == null ? "" : String(v).replace(/\s+/g, " ").trim();

const dIso = (s) => new Date(String(s).slice(0, 10) + "T00:00:00");

function reportLabelOf(i) {
  return (
    i.periodLabel ||
    "Tháng " +
      Number(i.datetime.slice(5, 7)) +
      "/" +
      i.datetime.slice(0, 4)
  );
}

function autoNarrative(i) {
  return (
    `Hồi ${fmtDT(i.datetime)}, tại ${i.route} ${fmtKm(i.km, i.m)}, xảy ra vụ TNGT${i.vehicles ? " liên quan " + i.vehicles : ""}` +
    `, làm ${i.deaths} người chết, ${i.injured} người bị thương. Hiện trạng: mặt đường ${String(i.roadCondition || "").toLowerCase()}, hệ thống ATGT ${String(i.atgt || "").toLowerCase()}.` +
    (i.cause ? ` Nguyên nhân sơ bộ: ${i.cause}.` : "")
  );
}

export {
  $,
  autoNarrative,
  cs,
  dIso,
  esc,
  fmtD,
  fmtDT,
  fmtKm,
  fmtKmV,
  kmVal,
  norm,
  pad,
  reportLabelOf,
  rk,
  toast,
  uid,
};
