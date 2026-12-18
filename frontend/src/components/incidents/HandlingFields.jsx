import { IS_ADMIN } from "../../runtime/core/access.js";
import { H_STATUS, setInfra } from "../../runtime/incidents/blackspots.js";

export function StatusBadge({ value: h }) {
  const s = h ? h.status : H_STATUS[0],
    col = ["#64748b", "#ca8a04", "#2563eb", "#ea580c", "#16a34a"][Math.max(0, H_STATUS.indexOf(s))];
  return (
    <span className="badge" style={{ background: col }}>
      {s}
    </span>
  );
}
export function InfrastructureField({ incident }) {
  if (!IS_ADMIN) return null;
  return (
    <select
      aria-label="Nguyên nhân do hạ tầng"
      className="inp"
      style={{ padding: "1px 4px", minWidth: 130 }}
      value={incident.infraCause || ""}
      onChange={(event) => setInfra(incident.id, event.currentTarget.value)}
    >
      <option value="">Chưa xác định</option>
      <option value="yes">Có – do hạ tầng</option>
      <option value="no">Không – loại khỏi phân loại</option>
    </select>
  );
}
