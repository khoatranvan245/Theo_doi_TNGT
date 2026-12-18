import { useState } from "react";
import { IncidentRows } from "../components/incidents/IncidentRows.jsx";
import { incidentRowsView, renderList, renderListPage } from "../runtime/incidents/list.js";
import { exportIncidentsXlsx } from "../runtime/handlers.js";

export default function IncidentListPage() {
  const data = incidentRowsView.useValue();
  return (
    <section id="tab-list" className="tab">
      <div className="card">
        <div className="flex flex-wrap justify-between items-center mb-2 gap-2">
          <h2 className="font-bold">
            Danh sách vụ TNGT{" "}
            <span id="listCount" className="text-sm font-normal text-slate-500">
              {data?.total ?? 0} vụ
            </span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              id="listClass"
              onChange={() => renderList()}
              className="inp"
              style={{ width: "auto" }}
            >
              <option value="">Mọi phân loại vị trí (Điều 14)</option>
              <option value="bd">Điểm hay xảy ra TNGT</option>
              <option value="pt">Điểm tiềm ẩn TNGT</option>
              <option value="none">Chưa thuộc điểm nào</option>
              <option value="excl">Loại khỏi phân loại (không do hạ tầng)</option>
            </select>
            <select
              id="listKind"
              onChange={() => renderList()}
              className="inp"
              style={{ width: "auto" }}
            >
              <option value="">Mọi loại vụ</option>
              <option value="death">TNGT có người chết</option>
              <option value="inj">TNGT chỉ có người bị thương</option>
              <option value="coll">Va chạm</option>
            </select>
            <input
              id="listSearch"
              onChange={() => renderList()}
              className="inp"
              placeholder="Tìm kiếm..."
              style={{ width: "200px" }}
            />
            <button
              className="btn green"
              onClick={() => exportIncidentsXlsx()}
              title="Xuất tất cả vụ khớp bộ lọc trên mọi trang"
            >
              Xuất Excel
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-2">
          Mỗi vụ được phân loại theo Điều 14 Thông tư 41/2024/TT-BGTVT: <b>loại vụ</b> (có người
          chết / chỉ có người bị thương / va chạm) và <b>vị trí</b> của vụ thuộc điểm hay xảy ra
          TNGT, điểm tiềm ẩn TNGT hay chưa thuộc điểm nào (quét {"{12 tháng gần nhất}"} trên từng
          đoạn tuyến, kèm điều kiện đạt). Cột “Nguyên nhân do hạ tầng?” áp dụng khoản 3 Điều 14:
          chọn “Không” thì vụ bị loại khỏi phân loại. Cột “Xử lý” theo dõi trình tự xử lý theo Điều
          15 cho điểm chứa vụ đó.
        </p>
        <IncidentPagination data={data} />
        <div className="scroll" id="listScroll" style={{ maxHeight: "640px" }}>
          <table className="t" id="listTable">
            <IncidentRows />
          </table>
        </div>
      </div>
    </section>
  );
}

export { renderList as render };

function IncidentPagination({ data }) {
  const { page = 1, pages = 1, total = 0, start = 0, end = 0 } = data ?? {};
  const [draft, setDraft] = useState(null);
  return (
    <nav
      aria-label="Phân trang danh sách vụ"
      className="flex flex-wrap items-center justify-between gap-2 mb-2 text-sm"
    >
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2">
          Số vụ mỗi trang{" "}
          <select
            id="listPageSize"
            onChange={() => renderListPage(1)}
            defaultValue="50"
            className="inp"
            style={{ width: "auto" }}
          >
            <option>25</option>
            <option>50</option>
            <option>100</option>
          </select>
        </label>
        <span id="listRange" className="text-slate-600" aria-live="polite">
          {total ? `${start + 1}–${end} / ${total} vụ` : "Không có kết quả"}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          id="listPrev"
          disabled={page === 1}
          onClick={() => renderListPage(page - 1)}
          type="button"
          className="btn disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Trước
        </button>
        <label className="flex items-center gap-1">
          Trang{" "}
          <input
            id="listPage"
            max={pages}
            disabled={pages === 1}
            onBlur={(e) => {
              renderListPage(e.target.valueAsNumber);
              setDraft(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="inp text-center"
            style={{ width: "5rem" }}
            type="number"
            min="1"
            value={draft ?? page}
            onChange={(e) => setDraft(e.target.value)}
          />
          <span id="listPages">/ {pages}</span>
        </label>
        <button
          id="listNext"
          disabled={page === pages}
          onClick={() => renderListPage(page + 1)}
          type="button"
          className="btn disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Sau
        </button>
      </div>
    </nav>
  );
}
