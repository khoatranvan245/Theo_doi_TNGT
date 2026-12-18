import { S } from "../../runtime/core/state.js";
import { dIso, fmtD } from "../../runtime/core/format.js";
import { IS_ADMIN } from "../../runtime/core/access.js";
import {
  monthlyRowsView,
  monthlyImportLogView,
  deleteReport,
} from "../../runtime/reports/monthly.js";
import { MergeBadge, Conflicts } from "../excel/MergeSummary.jsx";

export function MonthlyRows() {
  const data = monthlyRowsView.useValue();
  if (!data) return null;
  const { rep } = data;
  return (
    <tbody>
      <>
        <tr>
          <th>Kỳ báo cáo</th>
          <th>Văn phòng</th>
          <th>Từ ngày</th>
          <th>Đến ngày</th>
          <th>Số vụ QL trực tiếp</th>
          <th>Số vụ BOT / DN dự án</th>
          <th>Tổng vụ</th>
          <th>Chết</th>
          <th>Thương</th>
          <th>Đối chiếu tổng</th>
          <th>Lần gộp gần nhất</th>
          <th>File nguồn</th>
          <th></th>
        </tr>
        {rep.length ? (
          rep.map((r, index) => (
            <tr key={r.key}>
              <td className="font-semibold">{r.label}</td>
              <td>{r.office}</td>
              <td>{r.start ? fmtD(dIso(r.start)) : ""}</td>
              <td>{r.end ? fmtD(dIso(r.end)) : ""}</td>
              <td className="text-center">{r.nD}</td>
              <td className="text-center">{r.nB}</td>
              <td className="text-center font-bold">{r.nD + r.nB}</td>
              <td className="text-center">{r.deaths}</td>
              <td className="text-center">{r.injured}</td>
              <td>
                {r.ok ? (
                  <span className="badge" style={{ background: "#16a34a" }}>
                    Khớp
                  </span>
                ) : (
                  <span className="badge" style={{ background: "#dc2626" }}>
                    Lệch
                  </span>
                )}
              </td>
              <td className="text-xs">
                {r.merge
                  ? `+${r.merge.add} mới · ${r.merge.dup} trùng${r.merge.fill ? ` · bổ sung ${r.merge.fill}` : ""}${r.merge.conf ? ` · ${r.merge.conf} khác số liệu` : ""}`
                  : ""}
              </td>
              <td className="text-xs">
                {r.file} › {r.sheet}
              </td>
              <td>
                {IS_ADMIN && (
                  <button className="text-red-700 underline" onClick={() => deleteReport(r.key)}>
                    Xóa kỳ
                  </button>
                )}
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan="13" className="text-center text-slate-400 p-4">
              Chưa có báo cáo tháng nào. Chọn file mẫu báo cáo TNGT tháng của Văn phòng để nạp.
            </td>
          </tr>
        )}
      </>
    </tbody>
  );
}
export function MonthlyImportLog() {
  const data = monthlyImportLogView.useValue();
  if (!data) return null;
  const { lg } = data;
  return lg.length ? (
    lg.map((l, index) => {
      if (l.skip)
        return (
          <div key={index} className="text-xs text-slate-400">
            Sheet “{l.sheet}”: không phải sheet báo cáo theo mẫu – bỏ qua.
          </div>
        );
      if (l.error)
        return (
          <div key={index} className="text-xs text-red-700">
            Sheet “{l.sheet}”: {l.error}
          </div>
        );
      const r = l.res;
      return (
        <details key={index} className="border rounded p-2 mb-1">
          <summary className="cursor-pointer text-sm">
            <b>Sheet {l.sheet}</b> – {r.office} – {r.label} ({r.start ? fmtD(dIso(r.start)) : "?"} –{" "}
            {r.end ? fmtD(dIso(r.end)) : "?"}): <b>{r.incidents.length}</b> vụ (QL trực tiếp{" "}
            {r.tot.D}, BOT/DN dự án {r.tot.B}), chết {r.tot.deaths}, thương {r.tot.injured}{" "}
            {r.checks.every((c) => c.ok) ? (
              <span className="badge" style={{ background: "#16a34a" }}>
                khớp tổng của file
              </span>
            ) : (
              <span className="badge" style={{ background: "#dc2626" }}>
                lệch so với ô tổng của file – kiểm tra công thức tổng / ô “Tổng số vụ” bị trống
              </span>
            )}{" "}
            {r.warnings.length ? (
              <span className="badge" style={{ background: "#ca8a04" }}>
                {r.warnings.length} cảnh báo
              </span>
            ) : (
              ""
            )}
            {r.merge ? <MergeBadge result={r.merge} /> : ""}
          </summary>
          <table className="t mt-1">
            <tbody>
              <tr>
                <th>Chỉ tiêu</th>
                <th>Tổng theo file</th>
                <th>Phần mềm đọc được</th>
                <th></th>
              </tr>
              {r.checks.map((c, index) => (
                <tr key={index}>
                  <td>{c.name}</td>
                  <td>{c.file}</td>
                  <td>{c.parsed}</td>
                  <td>{c.ok ? "✓" : "✗ lệch"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.merge ? <Conflicts result={r.merge} /> : ""}
          {r.warnings.length ? (
            <ul className="list-disc pl-5 text-xs text-amber-800 mt-1">
              {r.warnings.slice(0, 40).map((w, index) => (
                <li key={index}>{w}</li>
              ))}
            </ul>
          ) : (
            ""
          )}
        </details>
      );
    })
  ) : (
    <div className="text-xs text-slate-400">Chưa có lần nhập nào trong phiên này.</div>
  );
}
