import { useState, useMemo } from "react";
import {
  dxFillCat,
  addCat,
  clearDF,
  removeChip,
  setChartOption,
  setMetric,
  setQuick,
  toggleChartRow,
} from "../../runtime/dashboard/controls.js";
import { DIMS, DXF, DXS, dxMv, bucketLabel } from "../../runtime/dashboard/charts.js";
import { ChartCanvas } from "../charts/ChartCanvas.jsx";
import { DrillTable } from "./DrillTable.jsx";
import { chartPanelView } from "../../runtime/dashboard/extended.js";

export function ChartControls() {
  const model = chartPanelView.useValue();
  const [dim, setDim] = useState(DXS.catDim);
  const [category, setCategory] = useState("");
  const rows = useMemo(() => (model ? dxFillCat(dim) : []), [model, dim]);
  const { options, quick, chips } = model || {
    options: DXS,
    quick: "year",
    chips: [],
  };
  const selected = rows.some((row) => row.label === category) ? category : "";
  const dimOpts = Object.keys(DIMS).map((k, index) => (
    <option key={index} value={k}>
      {DIMS[k].label}
    </option>
  ));
  const nm = (k) => (k === "bucket" ? "Thời gian" : DIMS[k].label.split(" (")[0]);
  const chipsView = chips.length ? (
    chips.map((c, i) => (
      <span
        key={i}
        className="badge"
        style={{ background: "#1e3a8a", padding: "3px 9px", fontSize: ".72rem" }}
      >
        {nm(c.k)}: {c.k === "bucket" ? bucketLabel(c.v, c.g) : c.v}{" "}
        <button
          onClick={() => removeChip(i)}
          style={{ marginLeft: "6px", fontWeight: "900" }}
          title="Bỏ lọc"
        >
          ✕
        </button>
      </span>
    ))
  ) : (
    <span className="text-xs text-slate-400">Chưa lọc chéo – bấm vào biểu đồ để lọc</span>
  );
  const categories = (
    <>
      <option value="">— chọn giá trị —</option>
      {rows.map((r, index) => (
        <option key={index} value={r.label}>
          {r.label} ({r.cases} vụ)
        </option>
      ))}
    </>
  );
  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <span className="lbl">Khoảng thời gian nhanh</span>
          <select
            id="dxQuick"
            value={quick}
            className="inp"
            onChange={(event) => setQuick(event.currentTarget.value)}
          >
            <option value="year">Năm hiện tại</option>
            <option value="month">Tháng này</option>
            <option value="lastmonth">Tháng trước</option>
            <option value="quarter">Quý này</option>
            <option value="d30">30 ngày qua</option>
            <option value="d90">90 ngày qua</option>
            <option value="m12">12 tháng qua</option>
            <option value="all">Tất cả các năm</option>
            <option value="custom" disabled={quick !== "custom"}>
              Tùy chọn (theo bộ lọc chung)
            </option>
          </select>
        </div>
        <div>
          <span className="lbl">Xu hướng chia theo</span>
          <select
            id="dxGran"
            value={options.gran}
            className="inp"
            onChange={(event) => setChartOption("gran", event.currentTarget.value)}
          >
            <option value="auto">Tự động</option>
            <option value="day">Ngày</option>
            <option value="week">Tuần</option>
            <option value="month">Tháng</option>
            <option value="quarter">Quý</option>
          </select>
        </div>
        <div>
          <span className="lbl">Chỉ số hiển thị</span>
          <select
            id="dxMetric"
            value={options.metric}
            className="inp"
            onChange={(event) => setMetric(event.currentTarget.value)}
          >
            <option value="cases">Số vụ TNGT</option>
            <option value="deaths">Số người chết</option>
            <option value="injured">Số người bị thương</option>
          </select>
        </div>
        <div>
          <span className="lbl">Biểu đồ cột theo</span>
          <select
            id="dxBarDim"
            value={options.barDim}
            className="inp"
            onChange={(event) => setChartOption("barDim", event.currentTarget.value)}
          >
            {dimOpts}
          </select>
        </div>
        <div>
          <span className="lbl">Biểu đồ tròn theo</span>
          <select
            id="dxPieDim"
            value={options.pieDim}
            className="inp"
            onChange={(event) => setChartOption("pieDim", event.currentTarget.value)}
          >
            {dimOpts}
          </select>
        </div>
        <label className="text-xs flex items-center gap-1 pb-2">
          <input
            type="checkbox"
            id="dxCmp"
            checked={options.compare}
            onChange={(event) => setChartOption("compare", event.currentTarget.checked)}
          />{" "}
          So với cùng kỳ năm trước
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-2 mt-3 pt-3 border-t">
        <div>
          <span className="lbl">Lọc theo danh mục</span>
          <select
            id="dxCatDim"
            value={dim}
            className="inp"
            onChange={(event) => {
              setDim(event.currentTarget.value);
              setCategory("");
            }}
          >
            {dimOpts}
          </select>
        </div>
        <div>
          <select
            id="dxCatVal"
            value={selected}
            onChange={(e) => setCategory(e.target.value)}
            className="inp"
            style={{ minWidth: "200px" }}
          >
            {categories}
          </select>
        </div>
        <button
          className="btn"
          onClick={() => {
            addCat(dim, selected);
            setCategory("");
          }}
        >
          Thêm bộ lọc
        </button>
        <button className="btn gray" onClick={() => clearDF()}>
          Xóa lọc chéo
        </button>
        <div id="dxChips" className="flex flex-wrap gap-1 items-center">
          {chipsView}
        </div>
      </div>
      <div className="text-[11px] text-slate-500 mt-2">
        Rê chuột vào biểu đồ để xem chi tiết; bấm vào cột, lát cắt hoặc điểm để lọc chéo (bấm lần
        nữa để bỏ chọn, có thể chọn nhiều); thẻ KPI, các biểu đồ và bảng chi tiết cập nhật theo.
      </div>
    </>
  );
}
function dxStructTbl(rows, dim, which) {
  const tot = rows.reduce((s, r) => s + dxMv(r), 0),
    sel = DXF.dims[dim];
  return (
    <table className="t">
      <tbody>
        <tr>
          <th>{DIMS[dim].label.split(" (")[0]}</th>
          <th>Số vụ</th>
          <th>Chết</th>
          <th>Thương</th>
          <th>% theo chỉ số</th>
        </tr>
        {rows.length ? (
          rows.map((r, x) => {
            const on =
              sel && (r.other ? [...r.otherSet].every((v) => sel.has(v)) : sel.has(r.label));
            return (
              <tr
                key={x}
                className="cursor-pointer"
                style={{
                  background: on ? "#dbeafe" : undefined,
                  fontWeight: on ? 700 : undefined,
                }}
                onClick={() => toggleChartRow(dim, which, x)}
              >
                <td>{r.label}</td>
                <td className="text-center">{r.cases}</td>
                <td className="text-center" style={{ color: "#b91c1c" }}>
                  {r.deaths}
                </td>
                <td className="text-center" style={{ color: "#ea580c" }}>
                  {r.injured}
                </td>
                <td className="text-center">
                  {tot ? ((dxMv(r) / tot) * 100).toFixed(1) + "%" : ""}
                </td>
              </tr>
            );
          })
        ) : (
          <tr>
            <td colSpan="5" className="text-center text-slate-400 p-3">
              Không có dữ liệu
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

function ChartCard({ id, chart, children }) {
  return (
    <div className="card">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h3 className="font-bold text-sm" id={id + "Title"}>
          {chart.title}
        </h3>
      </div>
      <div style={{ position: "relative", height: 310 }}>
        <ChartCanvas id={id} config={chart.config} aria-label={chart.title} />
        <div
          id={id + "Empty"}
          className="dx-empty"
          style={{ display: chart.empty ? "flex" : "none" }}
        >
          Không có dữ liệu theo bộ lọc hiện tại
        </div>
      </div>
      {children}
    </div>
  );
}
export function ChartPanel() {
  const data = chartPanelView.useValue();
  if (!data) return null;
  const { barRows, pieRows, options } = data;
  return (
    <>
      <div className="grid lg:grid-cols-2 gap-3">
        <ChartCard id="dxBar" chart={data.dxBar}>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-blue-800">
              Bảng số liệu của biểu đồ cột (bấm dòng để lọc)
            </summary>
            <div id="dxBarTbl" className="scroll mt-1" style={{ maxHeight: "260px" }}>
              {dxStructTbl(barRows, options.barDim, "bar")}
            </div>
          </details>
        </ChartCard>
        <ChartCard id="dxPie" chart={data.dxPie}>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-semibold text-blue-800">
              Bảng cơ cấu của biểu đồ tròn (bấm dòng để lọc)
            </summary>
            <div id="dxPieTbl" className="scroll mt-1" style={{ maxHeight: "260px" }}>
              {dxStructTbl(pieRows, options.pieDim, "pie")}
            </div>
          </details>
        </ChartCard>
        <ChartCard id="dxLine" chart={data.dxLine} />
        <ChartCard id="dxCombo" chart={data.dxCombo} />
      </div>
      <div className="card" id="dxDrillCard">
        <DrillTable />
      </div>
    </>
  );
}
