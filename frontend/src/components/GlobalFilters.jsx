import { filterOptions, activeFilters } from "../runtime/filters.js";
import { F } from "../runtime/analytics/filters.js";
import { dIso, fmtD } from "../runtime/core/format.js";
import { OFFICES } from "../runtime/core/constants.js";
import { resetFilters, setGroup, setProject } from "../runtime/groupPanel.js";
import { renderFilteredTab } from "../runtime/navigation.js";
import { clearDemo } from "../runtime/handlers.js";

function updateFilter(key, value) {
  F[key] = value;
  renderFilteredTab();
}
export default function GlobalFilters({ role }) {
  const { names, projects, ps, years, demo } = filterOptions.useValue();
  const { filters, count } = activeFilters.useValue();
  const cy = String(new Date().getFullYear());
  return (
    <>
      <datalist id="routeList">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <div
        id="demoBanner"
        hidden={!demo}
        className="bg-amber-100 text-amber-900 text-sm px-3 py-2 text-center"
      >
        Đang hiển thị <b>dữ liệu mẫu</b> (để xem thử các chức năng).{" "}
        {role === "ADMIN" && (
          <button className="underline font-semibold" onClick={() => clearDemo()}>
            Xóa dữ liệu mẫu
          </button>
        )}{" "}
        để bắt đầu nhập số liệu thật.
      </div>
      <div id="globalFilters" className="max-w-7xl mx-auto px-3 mt-3">
        <div className="card grid grid-cols-2 md:grid-cols-10 gap-2 items-end">
          <div>
            <span className="lbl">Tuyến đường</span>
            <select
              id="fRoute"
              value={filters.route || ""}
              onChange={(e) => updateFilter("route", e.target.value)}
              className="inp"
            >
              {["", ...names].map((r, index) => (
                <option key={index} value={r}>
                  {r ? r : "Tất cả tuyến"}
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className="lbl">Văn phòng QLĐB</span>
            <select
              id="fOffice"
              value={filters.office || ""}
              onChange={(e) => updateFilter("office", e.target.value)}
              className="inp"
            >
              {["", ...OFFICES].map((o, index) => (
                <option key={index} value={o}>
                  {o || "Tất cả văn phòng"}
                </option>
              ))}
            </select>
          </div>
          <div className="date-filter">
            <span className="lbl">Năm hiển thị</span>
            <select
              id="fYear"
              value={filters.year || ""}
              onChange={(e) => updateFilter("year", e.target.value)}
              className="inp"
            >
              <>
                {years.map((y, index) => (
                  <option key={index} value={y}>
                    {y === cy ? `Năm ${y} (hiện tại)` : `Năm ${y} (xem lại)`}
                  </option>
                ))}
                <option value="">Tất cả các năm</option>
              </>
            </select>
          </div>
          <div className="date-filter">
            <span className="lbl">Kỳ báo cáo</span>
            <select
              id="fPeriod"
              value={filters.period || ""}
              onChange={(e) => updateFilter("period", e.target.value)}
              className="inp"
            >
              <>
                <option value="">Tất cả kỳ</option>
                {Object.keys(ps)
                  .sort()
                  .map((k, index) => (
                    <option key={index} value={k}>
                      {ps[k]} (từ {fmtD(dIso(k))})
                    </option>
                  ))}
              </>
            </select>
          </div>
          <div className="date-filter">
            <span className="lbl">Từ ngày</span>
            <input
              type="date"
              id="fFrom"
              value={filters.from || ""}
              onChange={(e) => updateFilter("from", e.target.value)}
              className="inp"
            />
          </div>
          <div className="date-filter">
            <span className="lbl">Đến ngày</span>
            <input
              type="date"
              id="fTo"
              value={filters.to || ""}
              onChange={(e) => updateFilter("to", e.target.value)}
              className="inp"
            />
          </div>
          <div>
            <span className="lbl">Nhóm quản lý tuyến</span>
            <select
              id="fGroup"
              value={filters.group || ""}
              onChange={(e) => setGroup(e.target.value)}
              className="inp"
            >
              {[
                ["", "Tất cả (A + B)"],
                ["A", "Nhóm A – VP QLĐB trực tiếp"],
                ["B", "Nhóm B – BOT / DNDA"],
              ].map(([v, l], index) => (
                <option key={index} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className="lbl">DNDA / BOT</span>
            <select
              id="fProject"
              value={filters.project || ""}
              onChange={(e) => setProject(e.target.value)}
              className="inp"
            >
              <>
                <option value="">Tất cả DNDA</option>
                {projects.map((p, index) => (
                  <option key={index} value={p}>
                    {p}
                  </option>
                ))}
              </>
            </select>
          </div>
          <div>
            <button className="btn gray w-full" onClick={() => resetFilters()}>
              Xóa bộ lọc
            </button>
          </div>
          <div className="text-xs text-slate-500" id="fCount">
            {count} vụ theo bộ lọc
          </div>
        </div>
      </div>
    </>
  );
}
