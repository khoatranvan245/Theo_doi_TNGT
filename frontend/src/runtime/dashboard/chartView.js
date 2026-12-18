import { DIMS, DXF, DXS, METRIC_LABEL, dxColor, dxMv, lcf, rowTip, topRoute } from "./charts.js";
import { toggleBucket, toggleDim } from "./controls.js";
import { F } from "../analytics/filters.js";

const dxHover = (e, els) => {
  if (e && e.native && e.native.target)
    e.native.target.style.cursor = els.length ? "pointer" : "default";
};

/* ---- vẽ các biểu đồ ---- */
function drawBar(rows, dim) {
  const D = DIMS[dim],
    sel = DXF.dims[dim],
    hz = !!D.long,
    total = rows.reduce((s, r) => s + dxMv(r), 0);
  const isSel = (r) =>
    !sel || !sel.size || (r.other ? [...r.otherSet].every((v) => sel.has(v)) : sel.has(r.label));
  const title = `Biểu đồ cột – ${METRIC_LABEL[DXS.metric]} theo ${lcf(D.label.split(" (")[0])}`;
  const empty = !total;
  return {
    title,
    empty,
    config: {
      type: "bar",
      data: {
        labels: rows.map((r) => r.label),
        datasets: [
          {
            label: METRIC_LABEL[DXS.metric],
            data: rows.map(dxMv),
            backgroundColor: rows.map((r, i) => dxColor(dim, r.label, i) + (isSel(r) ? "" : "44")),
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: hz ? "y" : "x",
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "nearest", intersect: true },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (it) => it[0].label,
              label: (c) => rowTip(rows[c.dataIndex], total),
              afterBody: (c) => [
                isSel(rows[c[0].dataIndex]) && sel && sel.size
                  ? "Đang được chọn – bấm để bỏ lọc"
                  : "Bấm để lọc theo nhóm này",
              ],
            },
          },
        },
        onClick: (e, els) => {
          if (els.length) toggleDim(dim, rows[els[0].index]);
        },
        onHover: dxHover,
        scales: {
          [hz ? "x" : "y"]: { beginAtZero: true, ticks: { precision: 0 } },
          [hz ? "y" : "x"]: {
            ticks: { autoSkip: false, maxRotation: hz ? 0 : 40 },
          },
        },
      },
    },
  };
}

function drawPie(rows, dim) {
  const D = DIMS[dim],
    sel = DXF.dims[dim],
    total = rows.reduce((s, r) => s + dxMv(r), 0);
  const isSel = (r) =>
    !sel || !sel.size || (r.other ? [...r.otherSet].every((v) => sel.has(v)) : sel.has(r.label));
  const title = `Biểu đồ tròn – cơ cấu ${lcf(METRIC_LABEL[DXS.metric])} theo ${lcf(D.label.split(" (")[0])}`;
  const empty = !total;
  return {
    title,
    empty,
    config: {
      type: "doughnut",
      data: {
        labels: rows.map((r) => r.label),
        datasets: [
          {
            data: rows.map(dxMv),
            backgroundColor: rows.map((r, i) => dxColor(dim, r.label, i) + (isSel(r) ? "" : "44")),
            borderColor: "#fff",
            borderWidth: 2,
            offset: rows.map((r) => (sel && sel.size && isSel(r) ? 14 : 0)),
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "48%",
        plugins: {
          legend: {
            position: "right",
            labels: { boxWidth: 12, font: { size: 11 } },
            onClick: (e, item) => toggleDim(dim, rows[item.index]),
          },
          tooltip: {
            callbacks: {
              title: (it) => it[0].label,
              label: (c) => rowTip(rows[c.dataIndex], total),
              afterBody: () => ["Bấm để lọc / bỏ lọc nhóm này"],
            },
          },
        },
        onClick: (e, els) => {
          if (els.length) toggleDim(dim, rows[els[0].index]);
        },
        onHover: dxHover,
      },
    },
  };
}

function dxPrevYear(rows, g, list) {
  if (!(g === "month" && DXS.compare && F.year && !F.from && !F.to && !F.period)) return null;
  const py = String(+F.year - 1),
    m = {};
  list.forEach((i) => {
    if (String(i.datetime).slice(0, 4) === py) {
      const k = String(i.datetime).slice(5, 7);
      m[k] =
        (m[k] || 0) +
        (DXS.metric === "deaths" ? i.deaths : DXS.metric === "injured" ? i.injured : 1);
    }
  });
  return rows.map((r) => m[r.key.slice(5, 7)] || 0);
}

function drawLine(rows, g, prev) {
  const sel = DXF.bucket && DXF.bucket.gran === g ? DXF.bucket.keys : null,
    total = rows.reduce((s, r) => s + dxMv(r), 0),
    isSel = (k) => sel && sel.has(k);
  const title = `Biểu đồ đường – xu hướng ${lcf(METRIC_LABEL[DXS.metric])} theo ${{ day: "ngày", week: "tuần", month: "tháng", quarter: "quý" }[g]}`;
  const empty = !total && !(prev && prev.some((v) => v));
  const ds = [
    {
      label: METRIC_LABEL[DXS.metric] + (F.year ? " – năm " + F.year : ""),
      data: rows.map(dxMv),
      borderColor: "#1e3a8a",
      backgroundColor: "rgba(30,58,138,.12)",
      fill: true,
      tension: 0.25,
      pointRadius: rows.map((r) => (isSel(r.key) ? 8 : 4)),
      pointHoverRadius: 8,
      pointBackgroundColor: rows.map((r) => (isSel(r.key) ? "#dc2626" : "#1e3a8a")),
    },
  ];
  if (prev)
    ds.push({
      label: "Cùng kỳ năm " + (+F.year - 1),
      data: prev,
      borderColor: "#94a3b8",
      borderDash: [6, 4],
      fill: false,
      tension: 0.25,
      pointRadius: 3,
      pointHoverRadius: 6,
    });
  return {
    title,
    empty,
    config: {
      type: "line",
      data: { labels: rows.map((r) => r.label), datasets: ds },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: (it) => "Khoảng thời gian: " + it[0].label,
              label: (c) =>
                c.datasetIndex === 0
                  ? rowTip(rows[c.dataIndex], 0)[0]
                  : `${c.dataset.label}: ${c.parsed.y}`,
              afterBody: (c) => {
                const r = rows[c[0].dataIndex];
                return [
                  `Số vụ: ${r.cases} · vụ có người chết: ${r.deathCases}`,
                  `Chết: ${r.deaths} · Bị thương: ${r.injured}`,
                ].concat(topRoute(r) ? ["Tuyến nhiều vụ nhất: " + topRoute(r)] : [], [
                  "Bấm để lọc theo khoảng thời gian này",
                ]);
              },
            },
          },
        },
        onClick: (e, els) => {
          if (els.length) toggleBucket(rows[els[0].index].key, g);
        },
        onHover: dxHover,
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 } },
          x: { ticks: { maxRotation: 50, autoSkip: true } },
        },
      },
    },
  };
}

function drawCombo(rows, g) {
  const sel = DXF.bucket && DXF.bucket.gran === g ? DXF.bucket.keys : null,
    isSel = (k) => sel && sel.has(k),
    any = rows.some((r) => r.cases || r.deaths || r.injured);
  const title = "Biểu đồ kết hợp – đối chiếu số vụ, số người chết, số người bị thương";
  const empty = !any;
  return {
    title,
    empty,
    config: {
      type: "bar",
      data: {
        labels: rows.map((r) => r.label),
        datasets: [
          {
            type: "bar",
            label: "Số vụ TNGT",
            data: rows.map((r) => r.cases),
            backgroundColor: rows.map((r) => (isSel(r.key) ? "#dc2626" : "#1e3a8a99")),
            borderRadius: 3,
            yAxisID: "y",
            order: 3,
          },
          {
            type: "line",
            label: "Số người chết",
            data: rows.map((r) => r.deaths),
            borderColor: "#b91c1c",
            backgroundColor: "#b91c1c",
            tension: 0.25,
            pointRadius: 4,
            yAxisID: "y1",
            order: 1,
          },
          {
            type: "line",
            label: "Số người bị thương",
            data: rows.map((r) => r.injured),
            borderColor: "#ea580c",
            backgroundColor: "#ea580c",
            tension: 0.25,
            pointRadius: 4,
            yAxisID: "y1",
            order: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            callbacks: {
              title: (it) => "Khoảng thời gian: " + it[0].label,
              afterBody: (c) => {
                const r = rows[c[0].dataIndex];
                return [
                  `Vụ có người chết: ${r.deathCases}`,
                  r.cases
                    ? `Chết / 100 vụ: ${((r.deaths / r.cases) * 100).toFixed(1)} · Bị thương / vụ: ${(r.injured / r.cases).toFixed(2)}`
                    : "",
                ]
                  .filter(Boolean)
                  .concat(topRoute(r) ? ["Tuyến nhiều vụ nhất: " + topRoute(r)] : [], [
                    "Bấm để lọc theo khoảng thời gian này",
                  ]);
              },
            },
          },
        },
        onClick: (e, els) => {
          if (els.length) toggleBucket(rows[els[0].index].key, g);
        },
        onHover: dxHover,
        scales: {
          y: {
            beginAtZero: true,
            position: "left",
            title: { display: true, text: "Số vụ" },
            ticks: { precision: 0 },
          },
          y1: {
            beginAtZero: true,
            position: "right",
            title: { display: true, text: "Số người" },
            grid: { drawOnChartArea: false },
            ticks: { precision: 0 },
          },
          x: { ticks: { maxRotation: 50, autoSkip: true } },
        },
      },
    },
  };
}

export { drawBar, drawCombo, drawLine, drawPie, dxPrevYear };
