import { setRouteFilter } from "../../runtime/dashboard/routeSummary.js";
import { Fragment } from "react";
import { ChartCanvas } from "../charts/ChartCanvas.jsx";
import { RouteActions } from "./RouteActions.jsx";
import { panoramaView } from "../../runtime/dashboard/panorama.js";

export function Panorama() {
  const data = panoramaView.useValue();
  if (!data) return null;
  const { rows, showU, ncol, sum, pr, pU } = data;
  const c = (t) => (
    <>
      <td className="text-center">{t.n}</td>
      <td className="text-center" style={{ color: "#b91c1c" }}>
        {t.d}
      </td>
      <td className="text-center" style={{ color: "#ea580c" }}>
        {t.i}
      </td>
    </>
  );
  return (
    <div className="card" style={{ borderTop: "6px solid #0f766e" }}>
      <h2 className="font-bold mb-1">
        TOÀN CẢNH TNGT THEO TUYẾN CHUNG: TỔNG SỐ VỤ, TUYẾN QUẢN LÝ TRỰC TIẾP VÀ TUYẾN BOT / DOANH
        NGHIỆP DỰ ÁN
      </h2>
      <p className="text-xs text-slate-500 mb-2">
        Tên tuyến và số liệu theo đúng bảng “A. Tổng hợp TNGT theo tên các tuyến đường” (cùng một
        cách gom tuyến và cùng một danh mục tuyến). Chết / thương tính theo số người. Dùng nút{" "}
        <b style={{ color: "#1d4ed8" }}>Sửa</b> / <b style={{ color: "#b91c1c" }}>Xóa</b> ở cuối mỗi
        dòng để sửa hoặc xóa tuyến không đúng – số liệu các vụ TNGT được giữ nguyên, các mục khác tự
        cập nhật theo.
      </p>
      <div className="grid lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 overflow-auto" style={{ maxHeight: "460px" }}>
          <table className="t">
            <tbody>
              <tr>
                <th rowSpan="2">Văn phòng</th>
                <th rowSpan="2">Tuyến chung</th>
                <th colSpan="3" style={{ background: "#334155" }}>
                  TỔNG
                </th>
                <th colSpan="3" style={{ background: "#1e3a8a" }}>
                  QL TRỰC TIẾP
                </th>
                <th colSpan="3" style={{ background: "#c2410c" }}>
                  BOT / DN DỰ ÁN
                </th>
                {showU ? (
                  <th colSpan="3" style={{ background: "#64748b" }}>
                    CHƯA PHÂN LOẠI
                  </th>
                ) : (
                  ""
                )}
                <th rowSpan="2">Doanh nghiệp dự án (số vụ)</th>
                <th rowSpan="2">Thao tác</th>
              </tr>
              <tr>
                <th style={{ background: "#334155" }}>Vụ</th>
                <th style={{ background: "#334155" }}>Chết</th>
                <th style={{ background: "#334155" }}>Thương</th>
                <th style={{ background: "#1e3a8a" }}>Vụ</th>
                <th style={{ background: "#1e3a8a" }}>Chết</th>
                <th style={{ background: "#1e3a8a" }}>Thương</th>
                <th style={{ background: "#c2410c" }}>Vụ</th>
                <th style={{ background: "#c2410c" }}>Chết</th>
                <th style={{ background: "#c2410c" }}>Thương</th>
                {showU ? (
                  <>
                    <th style={{ background: "#64748b" }}>Vụ</th>
                    <th style={{ background: "#64748b" }}>Chết</th>
                    <th style={{ background: "#64748b" }}>Thương</th>
                  </>
                ) : (
                  ""
                )}
              </tr>
              {rows.length ? (
                rows.map((e, index) => (
                  <tr key={index} className="cursor-pointer" onClick={() => setRouteFilter(e.road)}>
                    <td>{e.office}</td>
                    <td className="font-medium text-blue-800">{e.road}</td>
                    {c(e.T)}
                    {c(e.D)}
                    {c(e.B)}
                    {showU ? c(e.U) : ""}
                    <td className="text-xs">
                      {Object.entries(e.comp).map(([k, v], index) => (
                        <Fragment key={index}>
                          {k}: <b>{v}</b>
                          <br />
                        </Fragment>
                      ))}
                    </td>
                    <td>
                      <RouteActions item={e} roads={rows} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={ncol} className="text-center text-slate-400 p-4">
                    Chưa có dữ liệu
                  </td>
                </tr>
              )}{" "}
              <tr className="font-bold" style={{ color: "#fff" }}>
                <td colSpan="2" style={{ background: "#0f766e" }}>
                  TỔNG CỘNG
                </td>
                {["T", "D", "B"].concat(showU ? ["U"] : []).map((k, index) => (
                  <Fragment key={index}>
                    <td className="text-center" style={{ background: "#0f766e" }}>
                      {sum[k].n}
                    </td>
                    <td className="text-center" style={{ background: "#0f766e" }}>
                      {sum[k].d}
                    </td>
                    <td className="text-center" style={{ background: "#0f766e" }}>
                      {sum[k].i}
                    </td>
                  </Fragment>
                ))}
                <td style={{ background: "#0f766e" }}></td>
                <td style={{ background: "#0f766e" }}></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div style={{ position: "relative", height: "300px" }}>
          <ChartCanvas id="chPeriod" config={data?.chPeriod} />
        </div>
      </div>
      <div className="overflow-auto mt-3" style={{ maxHeight: "320px" }}>
        <table className="t">
          <tbody>
            <tr>
              <th>Kỳ báo cáo</th>
              <th>Tổng vụ</th>
              <th style={{ background: "#1e3a8a" }}>Vụ QL trực tiếp</th>
              <th style={{ background: "#c2410c" }}>Vụ BOT / DN dự án</th>
              {pU ? <th style={{ background: "#64748b" }}>Vụ chưa phân loại</th> : ""}
              <th>Tổng chết</th>
              <th>Tổng thương</th>
              <th style={{ background: "#1e3a8a" }}>Chết / thương QLTT</th>
              <th style={{ background: "#c2410c" }}>Chết / thương BOT</th>
            </tr>
            {pr.length ? (
              pr.map((e, index) => (
                <tr key={index}>
                  <td className="font-semibold">{e.label}</td>
                  <td className="text-center font-bold">{e.D.n + e.B.n + e.U.n}</td>
                  <td className="text-center">{e.D.n}</td>
                  <td className="text-center">{e.B.n}</td>
                  {pU ? <td className="text-center">{e.U.n}</td> : ""}
                  <td className="text-center">{e.D.d + e.B.d + e.U.d}</td>
                  <td className="text-center">{e.D.i + e.B.i + e.U.i}</td>
                  <td className="text-center">
                    {e.D.d} / {e.D.i}
                  </td>
                  <td className="text-center">
                    {e.B.d} / {e.B.i}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8 + (pU ? 1 : 0)} className="text-center text-slate-400 p-3">
                  Chưa có dữ liệu
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
