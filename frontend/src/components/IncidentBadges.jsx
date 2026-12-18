import { LV_COLOR, ALERT_COLOR } from "../runtime/core/constants.js";
import { groupOf, projName } from "../runtime/routes/lookup.js";

export function LevelBadge({ value }) {
  return (
    <span className="badge" style={{ background: LV_COLOR[value] || "#64748b" }}>
      {value}
    </span>
  );
}
export function AlertBadge({ value }) {
  return (
    <span className="badge" style={{ background: ALERT_COLOR[value] || "#64748b" }}>
      {value}
    </span>
  );
}
export function Management({ value: i }) {
  const g = groupOf(i);
  if (g === "B")
    return (
      <>
        <span className="badge mgB">BOT / DNDA</span>
        <div className="text-[11px] font-semibold mt-0.5" style={{ color: "#c2410c" }}>
          {projName(i)}
        </div>
      </>
    );
  if (g === "A")
    return (
      <>
        <span className="badge mgA">Trực tiếp</span>
        <div className="text-[11px] text-slate-500 mt-0.5">VP QLĐB {i.office || ""}</div>
      </>
    );
  return <span className="badge mgU">Chưa phân loại</span>;
}
