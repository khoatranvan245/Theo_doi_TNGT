import { DXS } from "../../runtime/dashboard/charts.js";
import { fmtDT, fmtKm } from "../../runtime/core/format.js";
import { routeInfo } from "../../runtime/routes/lookup.js";
import { LevelBadge, Management } from "../IncidentBadges.jsx";
import {
  drillTableView,
  exportDrill,
  filterDrill,
  sortDrill,
  showMoreDrill,
} from "../../runtime/dashboard/drill.js";
import { showInc } from "../../runtime/handlers.js";

export function DrillTable() {
  const data = drillTableView.useValue();
  if (!data) return null;
  const { rows, dsum, isum, shown, chips } = data;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h3 className="font-bold text-sm">
          Chi tiết dữ liệu đang chọn: {rows.length} vụ ·{" "}
          <span style={{ color: "#b91c1c" }}>{dsum} chết</span> ·{" "}
          <span style={{ color: "#ea580c" }}>{isum} bị thương</span>
          {chips.length ? (
            <>
              {" "}
              <span className="text-xs font-normal text-slate-500">(đang lọc chéo)</span>
            </>
          ) : (
            ""
          )}
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            id="dxQ"
            className="inp"
            style={{ width: "190px" }}
            placeholder="Tìm trong danh sách…"
            value={DXS.q}
            onChange={(event) => filterDrill(event.currentTarget.value)}
          />
          <select
            value={DXS.sort}
            className="inp"
            style={{ width: "auto" }}
            onChange={(event) => sortDrill(event.currentTarget.value)}
          >
            <option value="time">Mới nhất trước</option>
            <option value="deaths">Nhiều người chết trước</option>
            <option value="injured">Nhiều người bị thương trước</option>
            <option value="route">Theo tuyến</option>
          </select>
          <button className="btn green" onClick={() => exportDrill()}>
            Xuất Excel danh sách này
          </button>
        </div>
      </div>
      <div className="scroll" style={{ maxHeight: "420px" }}>
        <table className="t">
          <tbody>
            <tr>
              <th>#</th>
              <th>Thời gian</th>
              <th>Tuyến – lý trình</th>
              <th>Mức độ</th>
              <th>Chết</th>
              <th>Thương</th>
              <th>Nguyên nhân</th>
              <th>Phương tiện</th>
              <th>Đơn vị quản lý tuyến</th>
              <th></th>
            </tr>
            {shown.length ? (
              shown.map((i, x) => (
                <tr key={i.id}>
                  <td>{x + 1}</td>
                  <td className="whitespace-nowrap">{fmtDT(i.datetime)}</td>
                  <td>
                    {routeInfo(i).route} {fmtKm(i.km, i.m)}
                  </td>
                  <td>
                    <LevelBadge value={i.level} />
                  </td>
                  <td className="text-center font-bold" style={{ color: "#b91c1c" }}>
                    {i.deaths || ""}
                  </td>
                  <td className="text-center" style={{ color: "#ea580c" }}>
                    {i.injured || ""}
                  </td>
                  <td style={{ minWidth: "150px" }}>{i.cause}</td>
                  <td>{i.vehicles}</td>
                  <td style={{ minWidth: "130px" }}>
                    <Management value={i} />
                  </td>
                  <td>
                    <button
                      className="text-blue-700 underline font-semibold"
                      onClick={() => showInc(i.id)}
                    >
                      Chi tiết
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="10" className="text-center text-slate-400 p-4">
                  Không có vụ nào theo bộ lọc hiện tại
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {rows.length > shown.length ? (
        <div className="mt-2 text-center">
          <button className="btn" onClick={() => showMoreDrill()}>
            Xem thêm 15 vụ (còn {rows.length - shown.length})
          </button>
        </div>
      ) : (
        ""
      )}
    </>
  );
}
