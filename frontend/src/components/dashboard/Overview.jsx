import { DXS } from "../../runtime/dashboard/charts.js";
import { fmtDT, fmtKm } from "../../runtime/core/format.js";
import { routeInfo } from "../../runtime/routes/lookup.js";
import { mgBadgeCls } from "../../runtime/analytics/groups.js";
import { LevelBadge, AlertBadge, Management } from "../IncidentBadges.jsx";
import {
  indicatorsView,
  recentIncidentsView,
  recentAlertsView,
} from "../../runtime/dashboard/overview.js";
import { setMetric } from "../../runtime/dashboard/controls.js";

export function Indicators() {
  const data = indicatorsView.useValue();
  if (!data) return null;
  const { k } = data;
  return k.map(([label, value, color, subtitle, metric]) => (
    <div
      key={label}
      className={metric ? "card cursor-pointer" : "card"}
      style={{
        borderLeft: "6px solid " + color,
        boxShadow: metric && DXS.metric === metric ? "0 0 0 3px " + color + "55" : undefined,
      }}
      onClick={metric ? () => setMetric(metric) : undefined}
      title={metric ? "Bấm để xem các biểu đồ theo chỉ số này" : undefined}
    >
      <div className="text-xs text-slate-500 font-semibold">{label}</div>
      <div className="text-3xl font-bold" style={{ color }}>
        {value}
      </div>
      <div className="text-[11px] text-slate-500">{subtitle}</div>
    </div>
  ));
}
export function RecentIncidents() {
  const data = recentIncidentsView.useValue();
  if (!data) return null;
  const { latest } = data;
  return (
    <tbody>
      <>
        <tr>
          <th>Thời gian</th>
          <th>Tuyến</th>
          <th>Lý trình</th>
          <th>Mức độ</th>
          <th>Chết</th>
          <th>Thương</th>
          <th>VP</th>
          <th>Đơn vị quản lý tuyến</th>
        </tr>
        {latest.length ? (
          latest.map((i, index) => (
            <tr key={index}>
              <td>{fmtDT(i.datetime)}</td>
              <td>{routeInfo(i).route}</td>
              <td>{fmtKm(i.km, i.m)}</td>
              <td>
                <LevelBadge value={i.level} />
              </td>
              <td>{i.deaths}</td>
              <td>{i.injured}</td>
              <td>{i.office}</td>
              <td style={{ minWidth: "130px" }}>
                <Management value={i} />
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan="8" className="text-center text-slate-400 p-4">
              Chưa có dữ liệu
            </td>
          </tr>
        )}
      </>
    </tbody>
  );
}
export function RecentAlerts() {
  const data = recentAlertsView.useValue();
  if (!data) return null;
  const { al } = data;
  return al.length ? (
    al.map((a, index) => (
      <div key={index} className="p-2 rounded bg-red-50 border border-red-200">
        <b>{a.route}</b>
        {fmtKm(a.from, 0)}–{fmtKm(a.to, 0)}: {a.cur} vụ (kỳ trước {a.prev}){" "}
        <AlertBadge value={a.level} />{" "}
        <span className={`badge ${mgBadgeCls(a.grp)}`}>
          {a.grp === "B" ? "BOT / DNDA" : a.grp === "A" ? "Trực tiếp" : "Chưa PL"}
        </span>
      </div>
    ))
  ) : (
    <div className="text-slate-400">Không có đoạn tăng đột biến.</div>
  );
}
