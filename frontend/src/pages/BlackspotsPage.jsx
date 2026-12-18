import { GroupBar } from "../components/dashboard/GroupBar.jsx";
import {
  ExcludedIncidents,
  SpotRows,
  SpotSummary,
  SpotCriteria,
} from "../components/incidents/Blackspots.jsx";
import { exportDossier, setSegLen, renderBlack } from "../runtime/incidents/blackspots.js";
import { renderGroupBar } from "../runtime/groupPanel.js";

export default function BlackspotsPage({ role }) {
  return (
    <section id="tab-black" className="tab">
      <div className="card">
        <div id="grpBarBlack" className="mb-3 p-2 rounded-lg bg-slate-50 border">
          <GroupBar page="black" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h2 className="font-bold">Điểm hay xảy ra TNGT và Điểm tiềm ẩn TNGT</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm flex items-center gap-2" hidden={role !== "ADMIN"}>
              Độ dài đoạn quét:{" "}
              <select
                id="bSegLen"
                hidden={role !== "ADMIN"}
                disabled={role !== "ADMIN"}
                className="inp"
                style={{ width: "auto" }}
                onChange={(e) => setSegLen(e.target.value)}
              >
                <option value="0.5">500 m</option>
                <option value="1">1.000 m</option>
              </select>
            </label>
            <button className="btn green" onClick={() => exportDossier("all")}>
              Xuất hồ sơ / bảng thống kê (Điều 14.4)
            </button>
            <button className="btn orange" onClick={() => exportDossier("B")}>
              Xuất hồ sơ các đoạn BOT / DNDA (đôn đốc khắc phục)
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-1">
          Phân loại theo Điều 14 Thông tư 41/2024/TT-BGTVT (sửa đổi bởi Thông tư 72/2025/TT-BXD);
          trình tự xử lý theo Điều 15. Các ngưỡng cấu hình ở tab Cài đặt.
        </p>
        <div id="blackSummary" className="text-sm mb-2">
          <SpotSummary />
        </div>
        <div id="blackCriteria">
          <SpotCriteria />
        </div>
        <div className="scroll" style={{ maxHeight: "620px" }}>
          <table className="t" id="blackTable">
            <SpotRows />
          </table>
        </div>
        <div id="blackExcluded">
          <ExcludedIncidents />
        </div>
      </div>
    </section>
  );
}

export function render() {
  renderGroupBar("black");
  renderBlack();
}
