import { GRP_COLOR } from "../../runtime/core/constants.js";
import { setGroup, setProject, groupBars } from "../../runtime/groupPanel.js";

export function GroupBar({ page }) {
  const data = groupBars[page].useValue();
  if (!data) return null;
  const { counts, tot, filters, scope, projects } = data;
  const n = (g) => counts[g];
  const pill = (g, label, cnt, col) => (
    <button
      type="button"
      className={`grp-pill ${filters.group === g ? "on" : ""}`}
      style={{ "--c": col }}
      onClick={() => setGroup(g)}
    >
      {label}
      <span className="n">{cnt}</span>
    </button>
  );
  const sel = (
    <select
      value={filters.project}
      className="inp"
      style={{ width: "auto", maxWidth: "380px", border: "2px solid #c2410c" }}
      onChange={(event) => setProject(event.currentTarget.value)}
    >
      <option value="">Tất cả DNDA / BOT</option>
      {projects.map((p) => (
        <option key={p} value={p}>
          {p}
        </option>
      ))}
    </select>
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {pill("", "Tất cả", tot, "#1e3a8a")}
        {pill("A", "Nhóm A – VP QLĐB trực tiếp", n("A"), GRP_COLOR.A)}
        {pill("B", "Nhóm B – BOT / DNDA", n("B"), GRP_COLOR.B)}
        {filters.group === "B" ? sel : ""}
        {n("U") ? (
          <span className="text-xs text-slate-500">
            ({n("U")} vụ chưa phân loại chỉ hiện ở “Tất cả”)
          </span>
        ) : (
          ""
        )}
      </div>
      <div className="text-xs mt-1 text-slate-600">
        Đang hiển thị: <b>{scope}</b> ·{" "}
        <b>
          {filters.period
            ? "theo kỳ báo cáo đã chọn"
            : filters.from || filters.to
              ? "theo khoảng ngày đã chọn"
              : filters.year
                ? "số liệu năm " + filters.year + " (các năm trước chỉ dùng để so sánh)"
                : "tất cả các năm"}
        </b>{" "}
        · số trên nút = số vụ TNGT theo các bộ lọc khác đang chọn
      </div>
    </>
  );
}
