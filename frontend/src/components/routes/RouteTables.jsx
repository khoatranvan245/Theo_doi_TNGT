import { useState, useMemo } from "react";
import { norm } from "../../runtime/core/format.js";
import { mk } from "../../runtime/routes/lookup.js";
import {
  routeSheetsView,
  routeNamesView,
  excelHistoryView,
  visibleRouteColumns,
  exportRouteNames,
} from "../../runtime/routes/table.js";
import { setHeader, setMap } from "../../runtime/routes/controls.js";
import {
  delRouteRow,
  delRouteSheet,
  editRouteRow,
  restoreDeletedRows,
} from "../../runtime/routes/editor.js";
import { autoRemap } from "../../runtime/excel/routeMapping.js";

export function RouteSheets() {
  const sheets = routeSheetsView.useValue();
  if (!sheets?.length)
    return <p className="text-slate-400 text-sm">Chưa nạp file số liệu tuyến.</p>;

  return sheets.map((sheet, index) => (
    <RouteSheet key={mk(sheet.sh) ?? index} sheet={sheet} si={index} />
  ));
}
const PAGE_SIZE = 200;
function RouteSheet({ sheet, si }) {
  const { sh, m } = sheet;
  const [query, setQuery] = useState(sh.q || "");
  const [page, setPage] = useState(0);
  const q = norm(query);
  const { hdr, columns, body } = useMemo(() => {
    const hdr = (sh.aoa[sh.headerRow] || []).map(String);
    const columns = visibleRouteColumns(hdr);
    const body = sh.aoa
      .slice(sh.headerRow + 1)
      .map((r, i) => [i, r])
      .filter(([, r]) => !q || norm(columns.map((c) => r[c]).join(" ")).includes(q));
    return { hdr, columns, body };
  }, [sheet, q]);
  const pages = Math.max(1, Math.ceil(body.length / PAGE_SIZE));
  const cur = Math.min(page, pages - 1);
  const slice = body.slice(cur * PAGE_SIZE, (cur + 1) * PAGE_SIZE);
  const sel = (key, label) => (
    <div>
      <span className="lbl">{label}</span>
      <select
        value={m[key] ?? ""}
        className="inp"
        onChange={(event) => setMap(si, key, event.currentTarget.value)}
      >
        <option value="">– không dùng –</option>
        {columns.map((i, index) => (
          <option key={index} value={i}>
            {hdr[i] || "Cột " + (i + 1)}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <details className="border rounded-lg mb-3" open={si < 2}>
      <summary className="cursor-pointer font-semibold p-2 bg-slate-100 rounded-lg">
        {sh.office ? (
          <>
            <span className="badge" style={{ background: "#1e3a8a" }}>
              VP {sh.office}
            </span>{" "}
          </>
        ) : (
          ""
        )}
        {sh.file || ""} › Sheet “{sh.name}” – {sh.aoa.length - sh.headerRow - 1} dòng dữ liệu ×{" "}
        {columns.length} cột
      </summary>
      <div className="p-2">
        <div className="mb-2">
          <button className="btn orange" onClick={() => autoRemap(si)}>
            Tự nhận diện lại cột và cập nhật danh mục tuyến
          </button>
          <span className="text-xs text-slate-500">
            Dùng khi các trường chưa tự cập nhật; có thể chọn cột thủ công ở các ô bên dưới.
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn" onClick={() => editRouteRow(si, -1)}>
              + Thêm dòng
            </button>
            <button className="btn red" onClick={() => delRouteSheet(si)}>
              Xóa sheet này
            </button>
            {sh.deleted && sh.deleted.length ? (
              <button className="btn gray" onClick={() => restoreDeletedRows(si)}>
                Khôi phục {sh.deleted.length} dòng đã xóa
              </button>
            ) : (
              ""
            )}
            <span className="text-xs text-slate-500 self-center">
              Mỗi dòng trong bảng có nút Sửa / Xóa; sau khi sửa hoặc xóa, các mục khác trong phần
              mềm tự cập nhật.
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">
          <div>
            <span className="lbl">Dòng tiêu đề (số thứ tự dòng)</span>
            <input
              type="number"
              className="inp"
              min="1"
              key={sh.headerRow}
              defaultValue={sh.headerRow + 1}
              onBlur={(event) => {
                const value = event.currentTarget.value;
                if (value !== String(sh.headerRow + 1)) setHeader(si, value);
              }}
            />
          </div>
          {sel("name", "Cột tên tuyến")}
          {sel("kmStart", "Cột lý trình đầu")}
          {sel("kmEnd", "Cột lý trình cuối")}
          {sel("km", "Cột lý trình (điểm)")}
          {sel("lat", "Cột vĩ độ")}
          {sel("lng", "Cột kinh độ")}
          {sel("latEnd", "Cột vĩ độ cuối")}
          {sel("lngEnd", "Cột kinh độ cuối")}
          {sel("desc", "Cột tên đoạn (nhận “(BOT …)” trong ngoặc)")}
          {sel("label", "Cột nhãn hiển thị trên bản đồ")}
          {sel("len", "Cột chiều dài (km)")}
          {sel("unit", "Cột Đơn vị nhập liệu (Văn phòng / Doanh nghiệp dự án)")}
          {sel("rtype", "Cột Loại đường")}
          {sel("office", "Cột Văn phòng QLĐB")}
          {sel("mgmt", "Cột hình thức quản lý (trực tiếp/BOT)")}
          {sel("project", "Cột dự án / nhà đầu tư")}
        </div>
        <div className="flex flex-wrap gap-2 items-center mb-2">
          <input
            className="inp"
            style={{ width: "220px" }}
            placeholder="Tìm trong sheet..."
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setPage(0);
            }}
          />
          <span className="text-xs text-slate-500">
            {body.length} dòng dữ liệu{q ? " (đã lọc)" : ""} – trang {cur + 1}/{pages}
          </span>
          <button className="btn gray" disabled={cur <= 0} onClick={() => setPage(cur - 1)}>
            ‹
          </button>
          <button className="btn gray" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>
            ›
          </button>
        </div>
        {sh.headerRow > 0 ? (
          <div className="text-xs bg-amber-50 border border-amber-200 rounded p-2 mb-2">
            <b>Các dòng phía trên tiêu đề:</b>
            <br />
            {sh.aoa
              .slice(0, sh.headerRow)
              .map((r) =>
                columns
                  .map((c) => r[c])
                  .filter((v) => v != null && v !== "")
                  .join(" | "),
              )
              .filter(Boolean)
              .map((v, i) => (
                <div key={i}>{v}</div>
              ))}
          </div>
        ) : (
          ""
        )}{" "}
        <div className="scroll">
          <table className="t">
            <tbody>
              <tr>
                <th>#</th>
                <th style={{ left: "0", zIndex: "2", whiteSpace: "nowrap" }}>Thao tác</th>
                {columns.map((c, index) => (
                  <th key={index}>{hdr[c]}</th>
                ))}
              </tr>
              {slice.map(([i, r]) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td
                    className="row-actions whitespace-nowrap"
                    style={{
                      position: "sticky",
                      left: "0",
                      background: "#eff6ff",
                      zIndex: "1",
                    }}
                  >
                    <button
                      className="text-blue-700 underline font-semibold"
                      onClick={() => editRouteRow(si, sh.headerRow + 1 + i)}
                    >
                      Sửa
                    </button>
                    <button
                      className="text-red-700 underline font-semibold"
                      onClick={() => delRouteRow(si, sh.headerRow + 1 + i)}
                    >
                      Xóa
                    </button>
                  </td>
                  {columns.map((c, index) => (
                    <td key={index}>{String(r[c] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}
export function ExcelHistory() {
  const { rows, message } = excelHistoryView.useValue();
  return rows?.length ? (
    <table className="t">
      <thead>
        <tr>
          <th>Thời điểm</th>
          <th>Tệp</th>
          <th>Số vụ thêm hoặc cập nhật</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            <td>{new Date(row.importedAt).toLocaleString("vi-VN")}</td>
            <td>{row.files.join(", ")}</td>
            <td>{row.incidentCount}</td>
          </tr>
        ))}
      </tbody>
    </table>
  ) : (
    message
  );
}
export function RouteNames() {
  const rows = routeNamesView.useValue();
  if (!rows?.length) return null;
  const f1 = (v) => (v ? (+v).toFixed(1) : "");
  return (
    <div className="border rounded-lg p-2 mb-3">
      <div className="flex flex-wrap justify-between items-center mb-2">
        <b>
          Danh sách tên các tuyến đường (theo đúng thông tin file số liệu tuyến) – {rows.length}{" "}
          tuyến
        </b>
        <button className="btn green" onClick={() => exportRouteNames()}>
          Xuất danh sách ra Excel
        </button>
      </div>
      <div className="scroll" style={{ maxHeight: "360px" }}>
        <table className="t">
          <tbody>
            <tr>
              <th>TT</th>
              <th>Văn phòng</th>
              <th>Tuyến (Tên cao tốc/quốc lộ)</th>
              <th>Tên tuyến đường (tên thông tin tuyến)</th>
              <th>Số đoạn</th>
              <th>Dài – QL trực tiếp (km)</th>
              <th>Dài – DN dự án/BOT (km)</th>
              <th>Dự án / DN</th>
              <th>Đường nhánh, nút giao gộp</th>
            </tr>
            {rows.map((e, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{e.office}</td>
                <td>{e.road}</td>
                <td className="font-medium">{e.route}</td>
                <td className="text-center">{e.segs}</td>
                <td className="text-center">{f1(e.lenD)}</td>
                <td className="text-center">{f1(e.lenB)}</td>
                <td>{[...e.proj].join("; ")}</td>
                <td className="text-center">{e.branch || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
