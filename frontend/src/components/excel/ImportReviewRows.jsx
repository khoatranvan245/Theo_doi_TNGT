import { useId, useState } from "react";
import { renameRoute } from "../../runtime/routes/lookup.js";
import { fmtDT, fmtKm } from "../../runtime/core/format.js";
import { OFFICES } from "../../runtime/core/constants.js";
import { importReviewView } from "../../runtime/core/feedback.js";

export function ImportReviewRows() {
  const data = importReviewView.useValue();
  if (!data) return null;
  const { names, rows, segments = [] } = data;
  const options = segments.length ? segments.map((s, index) => (
    <option key={index} value={index} data-segment={index}>
      {[renameRoute(s.route), s.office, s.kmFrom != null && s.kmTo != null
        ? `Km${s.kmFrom} – Km${s.kmTo}` : "", s.mgmt, s.project || s.company || s.label]
        .filter(Boolean).join(" · ")}
    </option>
  )) : names.map((name, index) => (
    <option key={index} value={name}>
      {name}
    </option>
  ));
  const offices = OFFICES.map((office, index) => <option key={index}>{office}</option>);
  return rows.map((item) => (
    <ReviewRow key={JSON.stringify([item.sheet, item.row])} {...{ item, segments, options, offices }} />
  ));
}

function ReviewRow({ item, segments, options, offices }) {
  const { sheet, row, raw, route, recognized, office, datetime, km, m, reason } = item;
  const [selected, setSelected] = useState("");
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const assignedOffice = segments[selected]?.office;
  const label = `Tuyến đúng cho dòng ${row}, sheet ${sheet}`;
  const current = recognized ? "Giữ " + route : "— Chưa gán —";
  const field = options.length ? (
    <select className="inp" data-field="route" aria-label={label}
      onChange={(event) => setSelected(event.target.value)}>
      <option value="">{current}</option>
      {options}
    </select>
  ) : (
    <input
      className="inp"
      data-field="route"
      aria-label={label}
      placeholder="Nhập tên tuyến đúng"
    />
  );
  const officeField = assignedOffice ? (
    assignedOffice
  ) : (
    <select
      className="inp"
      data-field="office"
      aria-label={`Văn phòng QLĐB dòng ${row}, sheet ${sheet}`}
    >
      <option value="">{office ? "Giữ " + office : "— Chưa xác định —"}</option>
      {offices}
    </select>
  );
  return (
    <>
      <tr data-review-row="">
        <td>{sheet}</td>
        <td>{row}</td>
        <td>{fmtDT(datetime)}</td>
        <td>{item.details?.kmUnknown ? "Chưa rõ" : fmtKm(km, m)}</td>
        <td>
          {raw || "Chưa xác định"}
          <div className="text-xs text-amber-800">{reason}</div>
          <button type="button" className="mt-1 text-blue-700 underline"
            aria-expanded={expanded} aria-controls={detailsId}
            onClick={() => setExpanded(!expanded)}>
            {expanded ? "Ẩn chi tiết" : "Xem chi tiết"}
            <span className="sr-only"> vụ dòng {row}, sheet {sheet}</span>
          </button>
        </td>
        <td>{field}</td>
        <td>{officeField}</td>
      </tr>
      <tr id={detailsId} hidden={!expanded}>
        <td colSpan={7} className="bg-slate-50">
          <IncidentDetails item={item} />
        </td>
      </tr>
    </>
  );
}

function IncidentDetails({ item }) {
  const d = item.details || {};
  const facts = [
    ["Mục trong tệp", d.section], ["Tỉnh, thành", d.province],
    ["Tuyến nhận dạng", item.route], ["Văn phòng ban đầu", item.office],
    ["Vĩ độ", d.lat], ["Kinh độ", d.lng], ["Dự án", d.project],
    ["Phương tiện", d.vehicles], ["Số người chết", d.deaths],
    ["Số người bị thương", d.injured], ["Nguyên nhân", d.cause],
  ].filter(([, value]) => String(value ?? "").trim());
  return (
    <div className="p-2 text-left text-sm whitespace-normal [overflow-wrap:anywhere]">
      {String(d.location ?? "").trim() && <p><strong>Vị trí trong tệp: </strong> {d.location}</p>}
      <p className="my-1 whitespace-pre-wrap"><strong>Diễn biến: </strong>{" "}
        {d.narrative || "Không có diễn biến riêng trong tệp."}
      </p>
      <dl className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-600">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
