import { GroupBar } from "../components/dashboard/GroupBar.jsx";
import { renderGroupBar } from "../runtime/groupPanel.js";
import { printReport, exportReportXlsx } from "../runtime/reports/export.js";
import { exportBotXlsx } from "../runtime/reports/bot.js";

export default function ReportsPage() {
  return (
    <section id="tab-report" className="tab">
      <div className="card">
        <h2 className="font-bold mb-2">Xuất báo cáo</h2>
        <p className="text-sm text-slate-600 mb-3">
          Báo cáo lấy theo bộ lọc đang chọn (tuyến, văn phòng, khoảng thời gian, nhóm quản lý tuyến)
          và kỳ so sánh ở tab “So sánh cùng kỳ”.
        </p>
        <div id="grpBarReport" className="mb-3 p-2 rounded-lg bg-slate-50 border">
          <GroupBar page="report" />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn green" onClick={() => exportReportXlsx()}>
            Xuất Excel (đầy đủ các sheet)
          </button>
          <button className="btn red" onClick={() => printReport()}>
            In / Lưu PDF theo biểu mẫu hành chính
          </button>
        </div>
        <div
          className="mt-3 p-3 rounded-lg border"
          style={{ borderColor: "#c2410c", background: "#fff7ed" }}
        >
          <div className="font-bold text-sm" style={{ color: "#c2410c" }}>
            Biểu tổng hợp riêng các đoạn tuyến BOT / Doanh nghiệp dự án (phục vụ lập văn bản đôn đốc
            khắc phục)
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Gồm: Biểu 1 – tổng hợp theo từng DNDA; Biểu 2 – điểm hay xảy ra TNGT / tiềm ẩn kèm đề
            nghị khắc phục; Biểu 3 – danh sách các vụ. Chọn một DNDA ở nút lọc phía trên để lập
            riêng cho từng DNDA.
          </p>
          <label className="flex items-center gap-2 text-sm mt-2">
            <input type="checkbox" id="rIncBot" defaultChecked /> Kèm biểu tổng hợp BOT / DNDA vào
            báo cáo Excel và bản in PDF (phụ lục)
          </label>
          <div className="flex flex-wrap gap-2 mt-2">
            <button className="btn orange" onClick={() => exportBotXlsx()}>
              Xuất riêng Excel BOT / DNDA
            </button>
            <button className="btn orange" onClick={() => printReport("bot")}>
              In / Lưu PDF riêng BOT / DNDA
            </button>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm mt-3">
          <input type="checkbox" id="rIncRoutes" /> Kèm toàn bộ số liệu tuyến đường (từ file Excel)
          vào file Excel xuất ra
        </label>
        <p className="text-xs text-slate-500 mt-2">
          Khi in: chọn “Lưu dưới dạng PDF”, khổ A4, lề mặc định. Nếu trình duyệt chặn cửa sổ bật
          lên, hãy cho phép trang này mở pop-up.
        </p>
      </div>
    </section>
  );
}

export function render() {
  renderGroupBar("report");
}
