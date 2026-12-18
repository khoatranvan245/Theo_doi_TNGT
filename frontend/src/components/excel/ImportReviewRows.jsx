import { fmtDT, fmtKm } from "../../runtime/core/format.js";
import { OFFICES } from "../../runtime/core/constants.js";
import { importReviewView } from "../../runtime/core/feedback.js";

export function ImportReviewRows() {
  const data = importReviewView.useValue();
  if (!data) return null;
  const { names, rows } = data;
  const options = names.map((name, index) => (
    <option key={index} value={name}>
      {name}
    </option>
  ));
  const offices = OFFICES.map((office, index) => <option key={index}>{office}</option>);
  return rows.map(({ sheet, row, raw, route, recognized, office, datetime, km, m }, index) => {
    const label = `Tuyến đúng cho dòng ${row}, sheet ${sheet}`;
    const current = recognized ? "Giữ " + route : "— Chưa gán —";
    const field = names.length ? (
      <select className="inp" data-field="route" aria-label={label}>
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
    const officeField = office ? (
      office
    ) : (
      <select
        className="inp"
        data-field="office"
        aria-label={`Văn phòng QLĐB dòng ${row}, sheet ${sheet}`}
      >
        <option value="">— Chưa xác định —</option>
        {offices}
      </select>
    );
    return (
      <tr key={index}>
        <td>{sheet}</td>
        <td>{row}</td>
        <td>{fmtDT(datetime)}</td>
        <td>{fmtKm(km, m)}</td>
        <td>{raw || "Chưa xác định"}</td>
        <td>{field}</td>
        <td>{officeField}</td>
      </tr>
    );
  });
}
