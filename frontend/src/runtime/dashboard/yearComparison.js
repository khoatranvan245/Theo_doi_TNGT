import { createView } from "../core/view.js";
import { F, filtered } from "../analytics/filters.js";
import { pctTxt } from "../analytics/periods.js";
import { pad } from "../core/format.js";

export const yearComparisonView = createView();

/* ============ SO SÁNH VỚI NĂM VÀ THÁNG LIỀN KỀ: số liệu các năm trước chỉ dùng cho bảng này (và báo cáo), không hiển thị ở các mục khác ============ */
let YOY_MONTH = 0;

function setYoYMonth(value) {
  YOY_MONTH = Number(value);
  renderYoY();
}
const YOY_ROWS = [
  ["Số vụ TNGT", "cases"],
  ["Số vụ có người chết", "deathCases"],
  ["Số người chết", "deaths"],
  ["Số người bị thương", "injured"],
];

function yoyData() {
  const now = new Date(),
    cy = now.getFullYear(),
    vy = F.year ? +F.year : cy,
    isCur = vy === cy,
    all = filtered({ noDate: true });
  const endM = isCur ? now.getMonth() + 1 : 12,
    endD = isCur ? now.getDate() : 31,
    m = YOY_MONTH >= 1 && YOY_MONTH <= 12 ? YOY_MONTH : endM;
  const agg = (y, m1, m2, d2) => {
    const r = { cases: 0, deathCases: 0, deaths: 0, injured: 0 };
    all.forEach((i) => {
      const d = String(i.datetime || "");
      if (+d.slice(0, 4) !== y) return;
      const m0 = +d.slice(5, 7),
        d0 = +d.slice(8, 10);
      if (m0 < m1 || m0 > m2) return;
      if (d2 && m0 === m2 && d0 > d2) return;
      r.cases++;
      r.deaths += i.deaths;
      r.injured += i.injured;
      if (i.deaths > 0) r.deathCases++;
    });
    return r;
  };
  const partial = isCur && m === now.getMonth() + 1,
    dLim = partial ? now.getDate() : 0,
    pm = m === 1 ? { y: vy - 1, m: 12 } : { y: vy, m: m - 1 },
    lim = isCur ? endD : 0;
  return {
    vy,
    cy,
    isCur,
    endM,
    endD,
    m,
    dLim,
    pm,
    ytd: { cur: agg(vy, 1, endM, lim), prev: agg(vy - 1, 1, endM, lim) },
    month: {
      cur: agg(vy, m, m, dLim),
      prevAdj: agg(pm.y, pm.m, pm.m, 0),
      prevYear: agg(vy - 1, m, m, dLim),
    },
    series: {
      cur: [...Array(12)].map((_, k) => agg(vy, k + 1, k + 1, 0)),
      prev: [...Array(12)].map((_, k) => agg(vy - 1, k + 1, k + 1, 0)),
    },
  };
}
const dPct = (c, p) => (p === 0 ? (c === 0 ? 0 : null) : ((c - p) / p) * 100);

function renderYoY() {
  const Y = yoyData();

  const labels = [...Array(12)].map((_, k) => "T" + (k + 1)),
    ds = (key) => [
      {
        label: "Năm " + (Y.vy - 1),
        data: Y.series.prev.map((x) => x[key]),
        backgroundColor: "#94a3b8",
      },
      {
        label: "Năm " + Y.vy,
        data: Y.series.cur.map((x) => x[key]),
        backgroundColor: "#1e3a8a",
      },
    ];
  const yoyCases = {
    type: "bar",
    data: { labels, datasets: ds("cases") },
    options: { responsive: true },
  };
  const yoyDeaths = {
    type: "bar",
    data: { labels, datasets: ds("deaths") },
    options: { responsive: true },
  };
  yearComparisonView.publish({ Y, yoyCases, yoyDeaths });
}

function yoyPrintHtml() {
  const Y = yoyData(),
    c = (v) => `<td class="c">${v}</td>`,
    sg = (d) => (d > 0 ? "+" : "") + d;
  const t1 = `<table><tr><th>Chỉ tiêu</th><th>Năm ${Y.vy} (01/01–${pad(Y.endD)}/${pad(Y.endM)})</th><th>Cùng kỳ năm ${Y.vy - 1}</th><th>Chênh lệch</th><th>% tăng/giảm</th></tr>${YOY_ROWS.map(
    ([l, k]) => {
      const cu = Y.ytd.cur[k],
        p = Y.ytd.prev[k];
      return `<tr><td>${l}</td>${c(cu)}${c(p)}${c(sg(cu - p))}${c(pctTxt(dPct(cu, p)))}</tr>`;
    },
  ).join("")}</table>`;
  const t2 = `<table><tr><th>Chỉ tiêu</th><th>Tháng ${Y.m}/${Y.vy}${Y.dLim ? " (đến ngày " + pad(Y.dLim) + ")" : ""}</th><th>Tháng liền trước (${Y.pm.m}/${Y.pm.y})</th><th>Chênh lệch</th><th>%</th><th>Cùng tháng năm ${Y.vy - 1}</th><th>Chênh lệch</th><th>%</th></tr>${YOY_ROWS.map(
    ([l, k]) => {
      const cu = Y.month.cur[k],
        a = Y.month.prevAdj[k],
        b = Y.month.prevYear[k];
      return `<tr><td>${l}</td>${c(cu)}${c(a)}${c(sg(cu - a))}${c(pctTxt(dPct(cu, a)))}${c(b)}${c(sg(cu - b))}${c(pctTxt(dPct(cu, b)))}</tr>`;
    },
  ).join("")}</table>`;
  return `<h2>II.2. SO SÁNH VỚI NĂM VÀ THÁNG LIỀN KỀ (số liệu các năm trước chỉ dùng để so sánh)</h2>${t1}<p></p>${t2}`;
}

function yoySheetRows() {
  const Y = yoyData(),
    r = [];
  YOY_ROWS.forEach(([l, k]) =>
    r.push({
      "Nội dung so sánh": `Năm ${Y.vy} (01/01–${pad(Y.endD)}/${pad(Y.endM)}) so với cùng kỳ năm ${Y.vy - 1}`,
      "Chỉ tiêu": l,
      "Kỳ hiện tại": Y.ytd.cur[k],
      "Kỳ so sánh": Y.ytd.prev[k],
      "Chênh lệch": Y.ytd.cur[k] - Y.ytd.prev[k],
      "% tăng/giảm": pctTxt(dPct(Y.ytd.cur[k], Y.ytd.prev[k])),
    }),
  );
  YOY_ROWS.forEach(([l, k]) =>
    r.push({
      "Nội dung so sánh": `Tháng ${Y.m}/${Y.vy} so với tháng liền trước (${Y.pm.m}/${Y.pm.y})`,
      "Chỉ tiêu": l,
      "Kỳ hiện tại": Y.month.cur[k],
      "Kỳ so sánh": Y.month.prevAdj[k],
      "Chênh lệch": Y.month.cur[k] - Y.month.prevAdj[k],
      "% tăng/giảm": pctTxt(dPct(Y.month.cur[k], Y.month.prevAdj[k])),
    }),
  );
  YOY_ROWS.forEach(([l, k]) =>
    r.push({
      "Nội dung so sánh": `Tháng ${Y.m}/${Y.vy} so với cùng tháng năm ${Y.vy - 1}`,
      "Chỉ tiêu": l,
      "Kỳ hiện tại": Y.month.cur[k],
      "Kỳ so sánh": Y.month.prevYear[k],
      "Chênh lệch": Y.month.cur[k] - Y.month.prevYear[k],
      "% tăng/giảm": pctTxt(dPct(Y.month.cur[k], Y.month.prevYear[k])),
    }),
  );
  return r;
}

export { YOY_ROWS, renderYoY, setYoYMonth, yoyPrintHtml, yoySheetRows };
