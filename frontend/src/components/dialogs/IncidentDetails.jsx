import { S } from "../../runtime/core/state.js";
import { KIND_COLOR } from "../../runtime/incidents/kind.js";
import { autoNarrative, fmtDT, fmtKm } from "../../runtime/core/format.js";
import { routeInfo } from "../../runtime/routes/lookup.js";
import { LevelBadge, Management } from "../IncidentBadges.jsx";
import { IS_ADMIN } from "../../runtime/core/access.js";
import { incidentDetailsView } from "../../runtime/incidents/details.js";
import { editIncident, closeInc } from "../../runtime/handlers.js";

const row = (a, b) => (
  <tr>
    <td className="font-semibold text-slate-600" style={{ width: "34%" }}>
      {a}
    </td>
    <td>{b || <span className="text-slate-400">—</span>}</td>
  </tr>
);

export function IncidentDetails() {
  const data = incidentDetailsView.useValue();
  if (!data) return null;
  const { i, k, gm } = data;
  return (
    <>
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3 className="font-bold">
          Chi tiết vụ TNGT – {routeInfo(i).route} {fmtKm(i.km, i.m)}
        </h3>
        <button className="btn gray" onClick={() => closeInc()}>
          Đóng
        </button>
      </div>
      <table className="t">
        <tbody>
          {row("Thời gian", fmtDT(i.datetime))}
          {row("Tuyến – lý trình", i.route + " " + fmtKm(i.km, i.m))}
          {row("Mức độ", <LevelBadge value={i.level} />)}
          {row(
            "Số người chết / bị thương",
            <>
              <b style={{ color: "#b91c1c" }}>{i.deaths}</b> chết ·{" "}
              <b style={{ color: "#ea580c" }}>{i.injured}</b> bị thương
            </>,
          )}
          {row(
            "Loại vụ (Điều 14)",
            <span className="badge" style={{ background: KIND_COLOR[k] }}>
              {k}
            </span>,
          )}
          {row("Văn phòng QLĐB", i.office)}
          {row("Đơn vị quản lý tuyến", <Management value={i} />)}
          {row("Phương tiện", i.vehicles)}
          {row("Nguyên nhân", i.cause)}
          {row("Mặt đường / ATGT", [i.roadCondition, i.atgt].filter(Boolean).join(" · "))}
          {row(
            "Tọa độ",
            i.lat ? (
              <>
                {(+i.lat).toFixed(5)}, {(+i.lng).toFixed(5)}{" "}
                <a
                  className="text-blue-700 underline ml-2"
                  target="_blank"
                  rel="noopener"
                  href={gm}
                >
                  Mở Google Maps
                </a>
              </>
            ) : (
              ""
            ),
          )}
          {row("Diễn biến", i.narrative || autoNarrative(i))}
        </tbody>
      </table>
      <div className="mt-3 flex gap-2">
        {IS_ADMIN && (
          <button
            className="btn orange"
            onClick={() => {
              closeInc();
              editIncident(i.id);
            }}
          >
            Sửa vụ này
          </button>
        )}
      </div>
    </>
  );
}
