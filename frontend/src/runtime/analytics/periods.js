function periodRange(type, y, n) {
  if (type === "month") return [new Date(y, n - 1, 1), new Date(y, n, 1)];
  if (type === "quarter")
    return [new Date(y, (n - 1) * 3, 1), new Date(y, n * 3, 1)];
  return [new Date(y, 0, 1), new Date(y + 1, 0, 1)];
}

function sumRange(list, [s, e]) {
  const x = list.filter((i) => {
    const d = new Date(i.datetime);
    return d >= s && d < e;
  });
  return {
    cases: x.length,
    deaths: x.reduce((a, i) => a + i.deaths, 0),
    injured: x.reduce((a, i) => a + i.injured, 0),
    items: x,
  };
}
const pct = (c, p) =>
  p === 0 ? (c > 0 ? null : 0) : ((c - p) / p) * 100;
const pctTxt = (v) =>
  v === null ? "mới phát sinh" : (v > 0 ? "+" : "") + v.toFixed(1) + "%";
/** So sánh kỳ hiện tại với cùng kỳ năm trước; trả dữ liệu cho Chart.js */
function comparePeriods(list, type, year, n) {
  const cur = sumRange(list, periodRange(type, year, n)),
    prev = sumRange(list, periodRange(type, year - 1, n));
  const rows = [
    ["Số vụ TNGT", "cases"],
    ["Số người chết", "deaths"],
    ["Số người bị thương", "injured"],
  ].map(([lb, k]) => ({
    label: lb,
    cur: cur[k],
    prev: prev[k],
    diff: cur[k] - prev[k],
    pct: pct(cur[k], prev[k]),
  }));
  const causeCount = {};
  cur.items.forEach(
    (i) =>
      (causeCount[i.cause || "Khác"] =
        (causeCount[i.cause || "Khác"] || 0) + 1),
  );
  return {
    rows,
    cur,
    prev,
    chart: {
      bar: {
        labels: rows.map((r) => r.label),
        datasets: [
          {
            label: "Cùng kỳ năm trước",
            data: rows.map((r) => r.prev),
            backgroundColor: "#94a3b8",
          },
          {
            label: "Kỳ hiện tại",
            data: rows.map((r) => r.cur),
            backgroundColor: "#1e3a8a",
          },
        ],
      },
      pie: {
        labels: Object.keys(causeCount),
        data: Object.values(causeCount),
      },
    },
  };
}

export { comparePeriods, pct, pctTxt };
