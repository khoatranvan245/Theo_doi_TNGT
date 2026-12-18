import { Fragment } from "react";
import { S } from "../../runtime/core/state.js";
import { ChartCanvas } from "../charts/ChartCanvas.jsx";
import { RouteActions } from "./RouteActions.jsx";
import { routeSummaryView, sumG, setRouteFilter } from "../../runtime/dashboard/routeSummary.js";

export function RouteSummary() {
  const data = routeSummaryView.useValue();
  if (!data) return null;
  const { D, showU, tot, topN } = data;
  const f1 = (v) => (+v).toFixed(1);
  const lvH = (color) => (
    <>
      <th style={{ background: color }}>Ít NT</th>
      <th style={{ background: color }}>NT</th>
      <th style={{ background: color }}>Rất NT</th>
      <th style={{ background: color }}>Đặc biệt</th>
    </>
  );

  const gcells = (g, isB, projects, total = false) => {
    const style = total ? { background: isB ? "#c2410c" : "#1e3a8a", color: "white" } : undefined;
    const badge = (count, background) =>
      count ? (
        total ? (
          count
        ) : (
          <span className="badge" style={{ background }}>
            {count}
          </span>
        )
      ) : null;
    return (
      <>
        {isB && <td style={{ minWidth: 110, ...style }}>{projects}</td>}
        <td className="text-center" style={style}>
          {g.len ? f1(g.len) : ""}
        </td>
        <td className="text-center font-bold" style={style}>
          {g.cases}
        </td>
        <td className="text-center" style={style || { color: "#b91c1c" }}>
          {g.deaths}
        </td>
        <td className="text-center" style={style || { color: "#ea580c" }}>
          {g.injured}
        </td>
        {g.lv.map((v, index) => (
          <td key={index} style={style} className="text-center">
            {v || ""}
          </td>
        ))}
        <td style={style} className="text-center">
          {badge(g.black, "#dc2626")}
        </td>
        <td style={style} className="text-center">
          {badge(g.pot, "#f97316")}
        </td>
      </>
    );
  };
  // ---- A. Tổng hợp theo tên tuyến đường
  const sumRows = D.offices.map((o, index) => (
    <Fragment key={index}>
      <tr className="bg-blue-900 text-white font-semibold">
        <td colSpan="9" style={{ background: "#1e3a8a", color: "#fff" }}>
          Văn phòng QLĐB {o.office}
        </td>
      </tr>
      {o.roads.map((rd, index) => {
        const t = sumG(rd.tot);
        return (
          <Fragment key={rd.road}>
            <tr className="bg-slate-200 font-semibold">
              <td colSpan="2">{rd.road}</td>
              <td className="text-center">{f1(t.len)}</td>
              <td className="text-center">{t.cases}</td>
              <td className="text-center">{t.deaths}</td>
              <td className="text-center">{t.injured}</td>
              <td className="text-center">{t.black}</td>
              <td className="text-center">{t.pot}</td>
              <td className="text-center">{t.last30}</td>
            </tr>
            {rd.rows.map((e, ri) => {
              const s = sumG(e);
              return (
                <tr key={ri} className="cursor-pointer" onClick={() => setRouteFilter(e.route)}>
                  <td className="text-center text-slate-400">{ri + 1}</td>
                  <td className="font-medium text-blue-800">
                    {e.route}
                    <RouteActions item={e} />
                  </td>
                  <td className="text-center">{s.len ? f1(s.len) : ""}</td>
                  <td className="text-center font-bold">{s.cases}</td>
                  <td className="text-center" style={{ color: "#b91c1c" }}>
                    {s.deaths}
                  </td>
                  <td className="text-center" style={{ color: "#ea580c" }}>
                    {s.injured}
                  </td>
                  <td className="text-center">
                    {s.black ? (
                      <span className="badge" style={{ background: "#dc2626" }}>
                        {s.black}
                      </span>
                    ) : (
                      ""
                    )}
                  </td>
                  <td className="text-center">
                    {s.pot ? (
                      <span className="badge" style={{ background: "#f97316" }}>
                        {s.pot}
                      </span>
                    ) : (
                      ""
                    )}
                  </td>
                  <td className="text-center">{s.last30 || ""}</td>
                </tr>
              );
            })}
          </Fragment>
        );
      })}
    </Fragment>
  ));
  // ---- B. Chi tiết: 2 cột QLTT | BOT
  const detRows = D.offices.map((o, index) => (
    <Fragment key={index}>
      <tr>
        <td
          colSpan={3 + 10 + 11 + (showU ? 1 : 0)}
          style={{ background: "#1e3a8a", color: "#fff", fontWeight: "600" }}
        >
          Văn phòng QLĐB {o.office}
        </td>
      </tr>
      {o.roads.map((rd, index) => (
        <Fragment key={index}>
          <tr className="bg-slate-200 font-semibold">
            <td colSpan="2">{rd.road}</td>
            <td className="text-center">{sumG(rd.tot).cases}</td>
            {gcells(rd.tot.D, false, "")}
            {gcells(rd.tot.B, true, "")}
            {showU ? <td className="text-center">{rd.tot.U.cases || ""}</td> : ""}
          </tr>
          {rd.rows.map((e, ri) => (
            <tr key={ri} className="cursor-pointer" onClick={() => setRouteFilter(e.route)}>
              <td className="text-center text-slate-400">{ri + 1}</td>
              <td className="font-medium text-blue-800" style={{ minWidth: "200px" }}>
                {e.route}
                <RouteActions item={e} />
              </td>
              <td className="text-center font-bold">{sumG(e).cases}</td>
              {gcells(e.D, false, "")}
              {gcells(e.B, true, [...e.projects].join("; "))}
              {showU ? <td className="text-center">{e.U.cases || ""}</td> : ""}
            </tr>
          ))}
        </Fragment>
      ))}
    </Fragment>
  ));
  return (
    <>
      <div className="card" style={{ borderTop: "6px solid #1e3a8a" }}>
        <h2 className="font-bold mb-1">A. TỔNG HỢP TNGT THEO TÊN CÁC TUYẾN ĐƯỜNG</h2>
        <p className="text-xs text-slate-500 mb-2">
          Tên tuyến theo đúng thông tin file số liệu tuyến. Bấm vào dòng để lọc phần mềm theo tuyến;
          dùng nút <b style={{ color: "#1d4ed8" }}>Sửa</b> / <b style={{ color: "#b91c1c" }}>Xóa</b>{" "}
          cạnh tên tuyến để đổi tên hoặc xóa – số liệu tuyến, Danh mục tuyến, vụ TNGT và các mục
          khác tự cập nhật theo.
        </p>
        <div className="grid lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 overflow-auto" style={{ maxHeight: "560px" }}>
            <table className="t">
              <tbody>
                <tr>
                  <th>TT</th>
                  <th>Tên tuyến đường</th>
                  <th>Dài (km)</th>
                  <th>Số vụ</th>
                  <th>Chết</th>
                  <th>Thương</th>
                  <th>Điểm hay xảy ra TNGT</th>
                  <th>Tiềm ẩn</th>
                  <th>30 ngày qua</th>
                </tr>
                {sumRows.length ? (
                  sumRows
                ) : (
                  <tr>
                    <td colSpan="9" className="text-center p-4 text-slate-400">
                      Chưa có danh mục tuyến. Nạp file số liệu tuyến ở tab “Tuyến đường (Excel)”.
                    </td>
                  </tr>
                )}{" "}
                <tr className="font-bold" style={{ color: "#fff" }}>
                  <td colSpan="2" style={{ background: "#1e3a8a" }}>
                    TỔNG CỘNG
                  </td>
                  <td className="text-center" style={{ background: "#1e3a8a" }}>
                    {f1(tot.len)}
                  </td>
                  <td className="text-center" style={{ background: "#1e3a8a" }}>
                    {tot.cases}
                  </td>
                  <td className="text-center" style={{ background: "#1e3a8a" }}>
                    {tot.deaths}
                  </td>
                  <td className="text-center" style={{ background: "#1e3a8a" }}>
                    {tot.injured}
                  </td>
                  <td className="text-center" style={{ background: "#1e3a8a" }}>
                    {tot.black}
                  </td>
                  <td className="text-center" style={{ background: "#1e3a8a" }}>
                    {tot.pot}
                  </td>
                  <td className="text-center" style={{ background: "#1e3a8a" }}>
                    {tot.last30}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div
            style={{ position: "relative", height: `${Math.max(220, topN.length * 24 + 60)}px` }}
          >
            {topN.length ? (
              <ChartCanvas id="chRoute" config={data?.chRoute} />
            ) : (
              <div className="text-slate-400 text-sm p-4">Chưa có vụ TNGT để vẽ biểu đồ</div>
            )}
          </div>
        </div>
      </div>
      <div className="card" style={{ borderTop: "6px solid #ea580c" }}>
        <h2 className="font-bold mb-1">
          B. CHI TIẾT SỐ LIỆU TNGT THEO TUYẾN: VĂN PHÒNG QUẢN LÝ TRỰC TIẾP và DOANH NGHIỆP DỰ ÁN /
          BOT
        </h2>
        <p className="text-xs text-slate-500 mb-2">
          Mỗi vụ được xếp vào cột quản lý trực tiếp hay cột Doanh nghiệp dự án / BOT theo tuyến và
          lý trình (đoạn có “BOT” trong tên hoặc do Doanh nghiệp dự án nhập liệu là đoạn BOT / DN dự
          án). NT = nghiêm trọng.
        </p>
        <div className="overflow-auto" style={{ maxHeight: "640px" }}>
          <table className="t">
            <tbody>
              <tr>
                <th rowSpan="2">TT</th>
                <th rowSpan="2">Tên tuyến đường</th>
                <th rowSpan="2">Tổng số vụ</th>
                <th colSpan="10" style={{ textAlign: "center", background: "#1e3a8a" }}>
                  VĂN PHÒNG QLĐB QUẢN LÝ TRỰC TIẾP
                </th>
                <th colSpan="11" style={{ textAlign: "center", background: "#c2410c" }}>
                  DOANH NGHIỆP DỰ ÁN / BOT
                </th>
                {showU ? (
                  <th rowSpan="2" style={{ background: "#64748b" }}>
                    Chưa phân loại (vụ)
                  </th>
                ) : (
                  ""
                )}
              </tr>
              <tr>
                <th style={{ background: "#1e3a8a" }}>Dài (km)</th>
                <th style={{ background: "#1e3a8a" }}>Số vụ</th>
                <th style={{ background: "#1e3a8a" }}>Chết</th>
                <th style={{ background: "#1e3a8a" }}>Thương</th>
                {lvH("#1e3a8a")}
                <th style={{ background: "#1e3a8a" }}>Điểm hay xảy ra TNGT</th>
                <th style={{ background: "#1e3a8a" }}>Tiềm ẩn</th>
                <th style={{ background: "#c2410c" }}>Dự án / DN</th>
                <th style={{ background: "#c2410c" }}>Dài (km)</th>
                <th style={{ background: "#c2410c" }}>Số vụ</th>
                <th style={{ background: "#c2410c" }}>Chết</th>
                <th style={{ background: "#c2410c" }}>Thương</th>
                {lvH("#c2410c")}
                <th style={{ background: "#c2410c" }}>Điểm hay xảy ra TNGT</th>
                <th style={{ background: "#c2410c" }}>Tiềm ẩn</th>
              </tr>
              {detRows.length ? (
                detRows
              ) : (
                <tr>
                  <td colSpan="24" className="text-center p-4 text-slate-400">
                    Chưa có dữ liệu
                  </td>
                </tr>
              )}{" "}
              {D.offices.length ? (
                <tr className="font-bold" style={{ color: "#fff" }}>
                  <td colSpan="2" style={{ background: "#334155" }}>
                    TỔNG CỘNG
                  </td>
                  <td className="text-center" style={{ background: "#334155" }}>
                    {tot.cases}
                  </td>
                  {gcells(D.grand.D, false, "", true)}
                  {gcells(D.grand.B, true, "", true)}
                  {showU ? (
                    <td className="text-center" style={{ background: "#64748b" }}>
                      {D.grand.U.cases}
                    </td>
                  ) : (
                    ""
                  )}
                </tr>
              ) : (
                ""
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
