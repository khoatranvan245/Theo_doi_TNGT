import { IS_ADMIN } from "../../runtime/core/access.js";
import { Conflicts } from "./MergeSummary.jsx";
import { editImportError, applyRouteAliasIdx } from "../../runtime/handlers.js";

export function IncidentImportResult({ data }) {
  const {
    total,
    mr,
    hasMonthly,
    monthlyAdded,
    G,
    upd,
    kept,
    inFile,
    errs,
    sheetInfo,
    unmatched,
    known,
    um,
    warn,
    repaired,
  } = data;
  const errorSummary = repaired ? (
    <>
      {errs.length > 0 && (
        <span className="text-red-700"> · {errs.length} dòng lỗi định dạng còn lại</span>
      )}
      <span className="text-teal-700"> · đã sửa và nhập {repaired} dòng lỗi định dạng</span>
    </>
  ) : (
    errs.length > 0 && (
      <span className="text-red-700">
        {" "}
        · <b>{errs.length}</b> dòng lỗi định dạng (đã bỏ qua)
      </span>
    )
  );
  const unmatchedRows =
    IS_ADMIN && unmatched.length ? (
      <details className="mt-1" open>
        <summary className="cursor-pointer text-xs text-amber-800 font-semibold">
          {unmatched.length} tên tuyến chưa gán. Nút Gán sẽ đổi tất cả vụ có cùng tên tuyến, kể cả
          vụ đã lưu trước đây, và ghi nhớ cho lần nhập sau.
        </summary>
        <table className="t mt-1">
          <tbody>
            <tr>
              <th>Tuyến ghi trong file</th>
              <th>Số vụ</th>
              <th>Gán về tuyến</th>
              <th></th>
            </tr>
            {unmatched.map((r, k) => (
              <tr key={k}>
                <td>{r}</td>
                <td className="text-center">{um[r]}</td>
                <td>
                  <select id={`al_${k}`} className="inp">
                    <option value="">— chọn tuyến —</option>
                    {known.map((x, index) => (
                      <option key={index} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <button className="btn orange" onClick={() => applyRouteAliasIdx(k)}>
                    Gán
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    ) : (
      ""
    );
  const errorList = () =>
    errs.length ? (
      <details className="mt-1" open>
        <summary className="cursor-pointer text-xs text-red-700 font-semibold">
          {errs.length} dòng lỗi định dạng – bấm để xem chi tiết
        </summary>
        <table className="t mt-1">
          <tbody>
            <tr>
              <th>Sheet</th>
              <th>Dòng Excel</th>
              <th>Lỗi</th>
              <th></th>
            </tr>
            {errs.slice(0, 200).map((e, k) => (
              <tr key={k}>
                <td>{e.sheet}</td>
                <td className="text-center">{e.row}</td>
                <td>{e.msg}</td>
                <td>
                  {IS_ADMIN && (
                    <button className="btn orange" onClick={() => editImportError(k)}>
                      Xem / sửa dòng
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {errs.length > 200 ? (
          <div className="text-xs text-slate-500">… và {errs.length - 200} dòng lỗi khác</div>
        ) : (
          ""
        )}
      </details>
    ) : (
      ""
    );
  return (
    <>
      <>
        <div className="text-green-700">
          Đọc {total} dòng dữ liệu: <b>thêm mới {mr.addedCount}</b> vụ
          {hasMonthly ? ` (+${monthlyAdded} vụ từ báo cáo tháng mẫu Văn phòng)` : ""}
          {mr.addedCount
            ? ` (Nhóm A ${G.A} · Nhóm B ${G.B}${G.U ? ` · chưa phân loại ${G.U}` : ""})`
            : ""}{" "}
          · <b>cập nhật {upd}</b> vụ theo file mới · trùng giữ bản cũ <b>{kept}</b> vụ
          {mr.filled ? ` (bổ sung ô còn trống cho ${mr.filled} vụ)` : ""}
          {inFile.length ? (
            <>
              {" "}
              · <b>{inFile.length}</b> dòng trùng ngay trong file (chỉ lấy dòng đầu)
            </>
          ) : (
            ""
          )}
          <span id="impIncErrorSummary">{errorSummary}</span>.
        </div>
        <div className="text-xs text-slate-600 mt-1">
          {sheetInfo.map((info, index) => (
            <div key={index}>{info}</div>
          ))}
          <br />
          Đã lưu dữ liệu và làm mới Tổng quan, Danh sách vụ, Bản đồ, Điểm hay xảy ra TNGT.
        </div>
      </>
      <div id="impIncLog">
        <>
          <div id="incidentImportErrors">{errorList()}</div>
          {inFile.length ? (
            <details className="mt-1">
              <summary className="cursor-pointer text-xs text-amber-800 font-semibold">
                {inFile.length} dòng trùng ngay trong file – bấm để xem
              </summary>
              <table className="t mt-1">
                <tbody>
                  <tr>
                    <th>Sheet</th>
                    <th>Dòng Excel</th>
                    <th>Trùng với dòng</th>
                    <th>Ghi chú</th>
                  </tr>
                  {inFile.slice(0, 100).map((e, index) => (
                    <tr key={index}>
                      <td>{e.sheet}</td>
                      <td className="text-center">{e.row}</td>
                      <td className="text-center">{e.first}</td>
                      <td>
                        {e.same
                          ? "giống hệt – bỏ qua"
                          : `khác số liệu (${e.d} so với ${e.d0}) – chỉ lấy dòng đầu`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          ) : (
            ""
          )}
          {unmatchedRows}
          {warn.length ? (
            <div className="text-xs text-amber-800 mt-1">Lưu ý: {warn.join("; ")}.</div>
          ) : (
            ""
          )}
          <Conflicts result={mr} />
        </>
      </div>
    </>
  );
}
