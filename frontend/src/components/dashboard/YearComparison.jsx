import { pctTxt } from "../../runtime/analytics/periods.js";
import { pad } from "../../runtime/core/format.js";
import { ChartCanvas } from "../charts/ChartCanvas.jsx";
import {
  yearComparisonView,
  YOY_ROWS,
  setYoYMonth,
} from "../../runtime/dashboard/yearComparison.js";

const dPct = (c, p) => (p === 0 ? (c === 0 ? 0 : null) : ((c - p) / p) * 100);
const yoyCells = (c, p) => {
  const d = c - p;
  return (
    <>
      <td className="text-center">{p}</td>
      <td className="text-center">
        {d > 0 ? "+" : ""}
        {d}
      </td>
      <td
        className="text-center"
        style={{ color: d > 0 ? "#b91c1c" : d < 0 ? "#15803d" : "#334155", fontWeight: "700" }}
      >
        {pctTxt(dPct(c, p))} {d > 0 ? "▲" : d < 0 ? "▼" : ""}
      </td>
    </>
  );
};

export function YearComparison() {
  const data = yearComparisonView.useValue();
  if (!data) return null;
  const { Y } = data;
  const msel = (
    <select
      value={Y.m}
      className="inp"
      style={{ width: "auto", display: "inline-block" }}
      onChange={(event) => setYoYMonth(event.currentTarget.value)}
    >
      {[...Array(12)].map((_, k) => (
        <option key={k} value={k + 1}>
          Tháng {k + 1}
        </option>
      ))}
    </select>
  );
  const tA = (
    <table className="t">
      <tbody>
        <tr>
          <th>Chỉ tiêu</th>
          <th>
            Năm {Y.vy}
            <div className="font-normal text-[11px]">
              (01/01 – {pad(Y.endD)}/{pad(Y.endM)})
            </div>
          </th>
          <th>Cùng kỳ năm {Y.vy - 1}</th>
          <th>Chênh lệch</th>
          <th>% tăng / giảm</th>
        </tr>
        {YOY_ROWS.map(([l, k], index) => (
          <tr key={index}>
            <td>{l}</td>
            <td className="text-center font-bold">{Y.ytd.cur[k]}</td>
            {yoyCells(Y.ytd.cur[k], Y.ytd.prev[k])}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const tB = (
    <table className="t">
      <tbody>
        <tr>
          <th rowSpan="2">Chỉ tiêu</th>
          <th rowSpan="2">
            Tháng {Y.m}/{Y.vy}
            {Y.dLim ? <div className="font-normal text-[11px]">(đến ngày {pad(Y.dLim)})</div> : ""}
          </th>
          <th colSpan="3">
            So với tháng liền trước ({Y.pm.m}/{Y.pm.y})
          </th>
          <th colSpan="3">
            So với cùng tháng năm trước ({Y.m}/{Y.vy - 1})
          </th>
        </tr>
        <tr>
          <th>Số liệu</th>
          <th>+/−</th>
          <th>%</th>
          <th>Số liệu</th>
          <th>+/−</th>
          <th>%</th>
        </tr>
        {YOY_ROWS.map(([l, k], index) => (
          <tr key={index}>
            <td>{l}</td>
            <td className="text-center font-bold">{Y.month.cur[k]}</td>
            {yoyCells(Y.month.cur[k], Y.month.prevAdj[k])}
            {yoyCells(Y.month.cur[k], Y.month.prevYear[k])}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <div className="card" style={{ borderTop: "6px solid #1e3a8a" }}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="font-bold text-sm">
          So sánh với năm và tháng liền kề{" "}
          <span className="font-normal text-xs text-slate-500">
            (số liệu các năm trước chỉ dùng để so sánh ở đây và trong báo cáo, không hiển thị ở các
            mục khác)
          </span>
        </h3>
        <div className="text-xs">Tháng so sánh: {msel}</div>
      </div>
      <div className="grid lg:grid-cols-2 gap-3">
        <div className="overflow-x-auto">{tA}</div>
        <div className="overflow-x-auto">
          {tB}
          {Y.dLim ? (
            <div className="text-[11px] text-slate-500 mt-1">
              Tháng {Y.m}/{Y.vy} đang diễn ra, tính đến ngày {pad(Y.dLim)}; so với cùng tháng năm
              trước cũng tính đến ngày {pad(Y.dLim)}, còn tháng liền trước tính cả tháng.
            </div>
          ) : (
            ""
          )}
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-4 mt-3">
        <div>
          <h4 className="font-semibold text-xs mb-1">
            Số vụ TNGT theo tháng: năm {Y.vy} so với năm {Y.vy - 1}
          </h4>
          <ChartCanvas id="yoyCases" config={data?.yoyCases} height="160" />
        </div>
        <div>
          <h4 className="font-semibold text-xs mb-1">
            Số người chết theo tháng: năm {Y.vy} so với năm {Y.vy - 1}
          </h4>
          <ChartCanvas id="yoyDeaths" config={data?.yoyDeaths} height="160" />
        </div>
      </div>
    </div>
  );
}
