import { createView } from "./core/view.js";
import { $ } from "./core/format.js";
import { currentAlerts, filtered } from "./analytics/filters.js";
import { comparePeriods } from "./analytics/periods.js";

export const comparisonRowsView = createView();
export const alertRowsView = createView();

function currentComparison() {
  const now = new Date();
  const type = $("cType")?.value ?? "month",
    y = Number($("cYear")?.value ?? now.getFullYear()),
    n = Number($("cN")?.value ?? now.getMonth() + 1) || 1;
  return { type, y, n, r: comparePeriods(filtered({ noDate: true }), type, y, n) };
}

function renderCompare() {
  const { type, y, n, r } = currentComparison();
  $("cNLbl").textContent =
    type === "month" ? "Tháng (1-12)" : type === "quarter" ? "Quý (1-4)" : "(không dùng)";
  const lbl =
      type === "month" ? `tháng ${n}/${y}` : type === "quarter" ? `quý ${n}/${y}` : `năm ${y}`,
    lblP = lbl.replace(String(y), String(y - 1));

  const cmpBar = {
    type: "bar",
    data: r.chart.bar,
    options: { responsive: true },
  };
  const cmpPie = {
    type: "pie",
    data: {
      labels: r.chart.pie.labels,
      datasets: [
        {
          data: r.chart.pie.data,
          backgroundColor: [
            "#1e3a8a",
            "#b91c1c",
            "#ea580c",
            "#ca8a04",
            "#16a34a",
            "#0891b2",
            "#7c3aed",
            "#db2777",
            "#64748b",
          ],
        },
      ],
    },
    options: { plugins: { legend: { position: "bottom" } } },
  };
  comparisonRowsView.publish({ lbl, lblP, r, cmpBar, cmpPie });
}

function renderAlerts() {
  const a = currentAlerts();
  alertRowsView.publish({ a });
}

export { currentComparison, renderAlerts, renderCompare };
