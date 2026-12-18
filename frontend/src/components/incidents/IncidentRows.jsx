import { S } from "../../runtime/core/state.js";
import { autoNarrative, fmtDT, fmtKm, fmtKmV } from "../../runtime/core/format.js";
import { findHandling, openHandle } from "../../runtime/incidents/blackspots.js";
import { CLASS_COLOR, KIND_COLOR, incKind } from "../../runtime/incidents/kind.js";
import { LevelBadge, Management } from "../IncidentBadges.jsx";
import { IS_ADMIN } from "../../runtime/core/access.js";
import { useState } from "react";
import { InfrastructureField, StatusBadge } from "./HandlingFields.jsx";
import { incidentRowsView } from "../../runtime/incidents/list.js";
import { editIncident, delIncident } from "../../runtime/handlers.js";

function Narrative({ text }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 180;
  return (
    <>
      <div
        style={{
          whiteSpace: "normal",
          overflowWrap: "anywhere",
          maxHeight: long && !expanded ? "4.5em" : undefined,
          overflow: expanded ? "visible" : "hidden",
        }}
      >
        {text}
      </div>
      {long && (
        <button
          className="text-blue-700 underline text-xs font-semibold mt-1"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Thu gọn" : "Hiện thêm"}
        </button>
      )}
    </>
  );
}
export function IncidentRows() {
  const data = incidentRowsView.useValue();
  if (!data) return null;
  const { rows, start } = data;
  return (
    <tbody>
      <>
        <tr>
          <th>#</th>
          <th>Thời gian</th>
          <th>Tuyến</th>
          <th>Lý trình</th>
          <th>Tọa độ</th>
          <th>Loại vụ (Điều 14)</th>
          <th>Mức độ</th>
          <th>Chết</th>
          <th>Thương</th>
          <th>Phương tiện</th>
          <th>Mặt đường</th>
          <th>ATGT</th>
          <th>Nguyên nhân</th>
          <th>VP</th>
          <th>Hình thức QL</th>
          <th>Phân loại vị trí (Điều 14)</th>
          <th>Nguyên nhân do hạ tầng? (khoản 3)</th>
          <th>Xử lý (Điều 15)</th>
          <th>Diễn biến</th>
          <th></th>
        </tr>
        {rows.length ? (
          rows.map(({ i, c }, x) => {
            const k = incKind(i),
              s = c.spot,
              h = s ? findHandling(s) : null,
              narrative = i.narrative || autoNarrative(i);
            return (
              <tr key={i.id}>
                <td>{start + x + 1}</td>
                <td>{fmtDT(i.datetime)}</td>
                <td>{i.route}</td>
                <td>{fmtKm(i.km, i.m)}</td>
                <td>{i.lat ? (+i.lat).toFixed(4) + ", " + (+i.lng).toFixed(4) : ""}</td>
                <td>
                  <span className="badge" style={{ background: KIND_COLOR[k] }}>
                    {k}
                  </span>
                </td>
                <td>
                  <LevelBadge value={i.level} />
                </td>
                <td>{i.deaths}</td>
                <td>{i.injured}</td>
                <td>{i.vehicles}</td>
                <td>{i.roadCondition}</td>
                <td>{i.atgt}</td>
                <td>{i.cause}</td>
                <td>{i.office}</td>
                <td style={{ minWidth: "130px" }}>
                  <Management value={i} />
                </td>
                <td style={{ minWidth: "230px" }}>
                  <span className="badge" style={{ background: CLASS_COLOR[c.code] }}>
                    {c.label}
                  </span>
                  {s ? (
                    <div className="text-[11px] text-slate-500 mt-1">
                      {fmtKmV(s.kmFrom)} – {fmtKmV(Math.max(s.kmTo, s.kmFrom))}:{" "}
                      {s.rules.join("; ")}
                    </div>
                  ) : (
                    ""
                  )}
                </td>
                <td>
                  <InfrastructureField incident={i} />
                </td>
                <td style={{ minWidth: "150px" }}>
                  {s ? (
                    <>
                      <StatusBadge value={h} />
                      <div className="mt-1">
                        {IS_ADMIN && (
                          <button
                            className="text-blue-700 underline font-semibold"
                            onClick={() => openHandle(c.k)}
                          >
                            Xử lý / hồ sơ
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400">Chưa thuộc điểm cần xử lý</span>
                  )}
                </td>
                <td style={{ minWidth: "260px", maxWidth: "360px" }}>
                  <Narrative text={narrative} />
                </td>
                <td className="row-actions whitespace-nowrap">
                  {IS_ADMIN && (
                    <>
                      <button
                        className="text-blue-700 underline"
                        onClick={() => editIncident(i.id)}
                      >
                        Sửa
                      </button>
                      <button className="text-red-700 underline" onClick={() => delIncident(i.id)}>
                        Xóa
                      </button>
                    </>
                  )}
                </td>
              </tr>
            );
          })
        ) : (
          <tr>
            <td colSpan="20" className="text-center p-4 text-slate-400">
              Không có dữ liệu
            </td>
          </tr>
        )}
      </>
    </tbody>
  );
}
