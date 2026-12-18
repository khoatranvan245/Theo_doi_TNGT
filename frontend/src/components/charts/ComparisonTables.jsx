import { fmtKm } from "../../runtime/core/format.js";
import { pctTxt } from "../../runtime/analytics/periods.js";
import { AlertBadge } from "../IncidentBadges.jsx";
import { comparisonRowsView, alertRowsView } from "../../runtime/comparison.js";

export function ComparisonRows() {
  const data = comparisonRowsView.useValue();
  if (!data) return null;
  const { lbl, lblP, r } = data;
  return (
    <tbody>
      <>
        <tr>
          <th>Chỉ tiêu</th>
          <th>{lbl}</th>
          <th>Cùng kỳ ({lblP})</th>
          <th>Chênh lệch</th>
          <th>% tăng/giảm</th>
        </tr>
        {r.rows.map((x, index) => (
          <tr key={index}>
            <td>{x.label}</td>
            <td>{x.cur}</td>
            <td>{x.prev}</td>
            <td>
              {x.diff > 0 ? "+" : ""}
              {x.diff}
            </td>
            <td
              style={{
                color: x.diff > 0 ? "#b91c1c" : x.diff < 0 ? "#15803d" : "#334155",
                fontWeight: "700",
              }}
            >
              {pctTxt(x.pct)} {x.diff > 0 ? "▲" : x.diff < 0 ? "▼" : ""}
            </td>
          </tr>
        ))}
      </>
    </tbody>
  );
}
export function AlertRows() {
  const data = alertRowsView.useValue();
  if (!data) return null;
  const { a } = data;
  return (
    <tbody>
      <>
        <tr>
          <th>#</th>
          <th>Cấp độ</th>
          <th>Tuyến</th>
          <th>Đoạn lý trình</th>
          <th>30 ngày qua</th>
          <th>30 ngày trước đó</th>
          <th>Tăng</th>
          <th>Chết</th>
          <th>Thương</th>
          <th>VP</th>
          <th>Gợi ý giải pháp ATGT sơ bộ</th>
        </tr>
        {a.length ? (
          a.map((x, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>
                <AlertBadge value={x.level} />
              </td>
              <td>{x.route}</td>
              <td>
                {fmtKm(x.from, 0)} – {fmtKm(x.to, 0)}
              </td>
              <td>{x.cur}</td>
              <td>{x.prev}</td>
              <td>{pctTxt(x.pct)}</td>
              <td>{x.deaths}</td>
              <td>{x.injured}</td>
              <td>{x.office}</td>
              <td style={{ minWidth: "300px" }}>
                <ul className="list-disc pl-4">
                  {x.sug.map((s, index) => (
                    <li key={index}>{s}</li>
                  ))}
                </ul>
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan="11" className="text-center p-4 text-slate-400">
              Hiện không có đoạn nào tăng đột biến trong 30 ngày qua
            </td>
          </tr>
        )}
      </>
    </tbody>
  );
}
