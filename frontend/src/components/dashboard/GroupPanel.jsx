import { Fragment } from "react";
import { F } from "../../runtime/analytics/filters.js";
import { mgBadgeCls } from "../../runtime/analytics/groups.js";
import { GRP_COLOR, GRP_LABEL, OFFICES } from "../../runtime/core/constants.js";
import { setGroup, setProject, groupPanelView } from "../../runtime/groupPanel.js";

export function GroupPanel() {
  const data = groupPanelView.useValue();
  if (!data) return null;
  const { GS, G, B } = data;
  const m = (l, v, c) => (
    <div className="text-center">
      <div className="text-[11px] text-slate-500 leading-tight">{l}</div>
      <div className="text-xl font-bold" style={{ color: c }}>
        {v}
      </div>
    </div>
  );
  const card = (g) => {
    const s = G[g],
      col = GRP_COLOR[g];
    return (
      <div
        className="card cursor-pointer"
        style={{
          borderTop: `6px solid ${col}`,
          boxShadow: F.group === g ? "0 0 0 3px " + col + "55" : undefined,
        }}
        onClick={() => setGroup(g)}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-sm leading-snug" style={{ color: col }}>
            {GRP_LABEL[g]}
          </h3>
          <span className={`badge ${mgBadgeCls(g)}`}>{g === "A" ? "Trực tiếp" : "BOT / DNDA"}</span>
        </div>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mt-2">
          {m("Số vụ", s.cases, "#1e3a8a")}
          {m("Vụ có người chết", s.deathCases, "#b91c1c")}
          {m("Chết", s.deaths, "#b91c1c")}
          {m("Thương", s.injured, "#ea580c")}
          {m("Điểm hay xảy ra TNGT", s.black, "#7f1d1d")}
          {m("Tiềm ẩn", s.pot, "#c2410c")}
        </div>
        <div className="text-[11px] text-slate-500 mt-1">
          30 ngày qua: {s.last30} vụ · bấm để lọc theo nhóm
        </div>
      </div>
    );
  };
  const offs = [...OFFICES, ...Object.keys(GS.OFF).filter((o) => !OFFICES.includes(o))].filter(
    (o) => GS.OFF[o],
  );
  const oc = (s) => (
    <>
      <td className="text-center font-bold">{s.cases}</td>
      <td className="text-center" style={{ color: "#b91c1c" }}>
        {s.deaths}
      </td>
      <td className="text-center" style={{ color: "#ea580c" }}>
        {s.injured}
      </td>
      <td className="text-center">{s.black || s.pot ? s.black + " / " + s.pot : ""}</td>
    </>
  );
  const offTbl = (
    <div className="card">
      <h3 className="font-bold text-sm mb-1">Phân tách theo Văn phòng QLĐB</h3>
      <div className="overflow-auto">
        <table className="t">
          <tbody>
            <tr>
              <th rowSpan="2">Văn phòng</th>
              <th colSpan="4" style={{ textAlign: "center", background: "#15803d" }}>
                NHÓM A – Trực tiếp
              </th>
              <th colSpan="4" style={{ textAlign: "center", background: "#c2410c" }}>
                NHÓM B – BOT / DNDA
              </th>
            </tr>
            <tr>
              {["Vụ", "Chết", "Thương", "Đen / tiềm ẩn"].map((x, index) => (
                <th key={index} style={{ background: "#15803d" }}>
                  {x}
                </th>
              ))}
              {["Vụ", "Chết", "Thương", "Đen / tiềm ẩn"].map((x, index) => (
                <th key={index} style={{ background: "#c2410c" }}>
                  {x}
                </th>
              ))}
            </tr>
            {offs.length ? (
              offs.map((o, index) => (
                <tr key={index}>
                  <td className="font-semibold">{o}</td>
                  {oc(GS.OFF[o].A)}
                  {oc(GS.OFF[o].B)}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="9" className="text-center text-slate-400 p-3">
                  Chưa có dữ liệu
                </td>
              </tr>
            )}{" "}
            <tr className="font-bold">
              <td style={{ background: "#334155", color: "#fff" }}>Cộng</td>
              {[G.A, G.B].map((s, index) => (
                <Fragment key={index}>
                  <td className="text-center" style={{ background: "#334155", color: "#fff" }}>
                    {s.cases}
                  </td>
                  <td className="text-center" style={{ background: "#334155", color: "#fff" }}>
                    {s.deaths}
                  </td>
                  <td className="text-center" style={{ background: "#334155", color: "#fff" }}>
                    {s.injured}
                  </td>
                  <td className="text-center" style={{ background: "#334155", color: "#fff" }}>
                    {s.black} / {s.pot}
                  </td>
                </Fragment>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
  const th = (x) => (
    <th key={x} style={{ background: "#c2410c" }}>
      {x}
    </th>
  );
  const projTbl = (
    <div className="card" style={{ borderTop: "6px solid #c2410c" }}>
      <h3 className="font-bold text-sm mb-1" style={{ color: "#c2410c" }}>
        Nhóm B – TNGT theo từng Nhà đầu tư BOT / Doanh nghiệp dự án (bấm vào dòng để lọc)
      </h3>
      <div className="scroll" style={{ maxHeight: "360px" }}>
        <table className="t">
          <tbody>
            <tr>
              {[
                "TT",
                "Văn phòng",
                "DNDA / Nhà đầu tư BOT",
                "Phạm vi quản lý",
                "Số vụ",
                "Vụ có người chết",
                "Chết",
                "Thương",
                "Điểm hay xảy ra TNGT",
                "Tiềm ẩn",
                "30 ngày qua",
              ].map(th)}
            </tr>
            {B.rows.length ? (
              B.rows.map((e, i) => (
                <tr key={i} className="cursor-pointer" onClick={() => setProject(e.project)}>
                  <td className="text-center text-slate-400">{i + 1}</td>
                  <td className="text-center">{e.office}</td>
                  <td>
                    <span className="badge mgB">BOT / DNDA</span>
                    <b style={{ color: "#c2410c" }}>{e.project}</b>
                  </td>
                  <td className="text-xs" style={{ minWidth: "180px" }}>
                    {e.range || [...e.routes].join("; ")}
                  </td>
                  <td className="text-center font-bold">{e.cases}</td>
                  <td className="text-center">{e.deathCases || ""}</td>
                  <td className="text-center" style={{ color: "#b91c1c" }}>
                    {e.deaths || ""}
                  </td>
                  <td className="text-center" style={{ color: "#ea580c" }}>
                    {e.injured || ""}
                  </td>
                  <td className="text-center">
                    {e.black ? (
                      <span className="badge" style={{ background: "#dc2626" }}>
                        {e.black}
                      </span>
                    ) : (
                      ""
                    )}
                  </td>
                  <td className="text-center">
                    {e.pot ? (
                      <span className="badge" style={{ background: "#f97316" }}>
                        {e.pot}
                      </span>
                    ) : (
                      ""
                    )}
                  </td>
                  <td className="text-center">{e.last30 || ""}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="11" className="text-center text-slate-400 p-4">
                  Chưa có số liệu BOT / DNDA
                </td>
              </tr>
            )}{" "}
            {B.rows.length ? (
              <tr className="font-bold" style={{ color: "#fff" }}>
                <td colSpan="4" style={{ background: "#c2410c" }}>
                  TỔNG CỘNG NHÓM B
                </td>
                {[
                  B.tot.cases,
                  B.tot.deathCases,
                  B.tot.deaths,
                  B.tot.injured,
                  B.tot.black,
                  B.tot.pot,
                  B.tot.last30,
                ].map((v, index) => (
                  <td key={index} className="text-center" style={{ background: "#c2410c" }}>
                    {v}
                  </td>
                ))}
              </tr>
            ) : (
              ""
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
  return (
    <>
      <div className="grid md:grid-cols-2 gap-3">
        {card("A")}
        {card("B")}
      </div>
      {G.U.cases ? (
        <div className="text-xs text-slate-500">
          Chưa phân loại (chưa xác định Nhóm A / B): <b>{G.U.cases}</b> vụ – khai báo trong Cài đặt
          › Danh mục tuyến.
        </div>
      ) : (
        ""
      )}
      <div className="grid lg:grid-cols-2 gap-3">
        {offTbl}
        {projTbl}
      </div>
    </>
  );
}
