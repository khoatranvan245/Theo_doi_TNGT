import { Feedback } from "../components/excel/Feedback.jsx";
import { MonthlyImportLog, MonthlyRows } from "../components/reports/MonthlyRows.jsx";
import { renderMonthly } from "../runtime/reports/monthly.js";
import { useState } from "react";

import DuplicatePolicyField from "../components/DuplicatePolicyField.jsx";
import OfficeOptions from "../components/OfficeOptions.jsx";

export default function MonthlyReportPage({ role }) {
  return (
    <section id="tab-monthly" className="tab">
      <div className="card">
        <h2 className="font-bold mb-1">
          Cập nhật số liệu TNGT hàng tháng từ file báo cáo của các Văn phòng
        </h2>
        <p className="text-sm text-slate-600 mb-3">
          Các Văn phòng gửi báo cáo theo <b>file mẫu “BC_TNGT_THÁNG_…”</b> (mỗi sheet là một kỳ báo
          cáo từ ngày 12 tháng trước đến ngày 12 tháng này). Chọn file (có thể chọn nhiều file):
          phần mềm tự đọc Văn phòng, kỳ báo cáo, từng vụ TNGT (thời gian, lý trình, tuyến đường,
          người chết/bị thương, phương tiện, nguyên nhân…), tự phân loại{" "}
          <b>đoạn Văn phòng quản lý trực tiếp</b> (mục A) và <b>đoạn BOT / Doanh nghiệp dự án</b>{" "}
          (mục B, kèm tên doanh nghiệp), rồi cập nhật toàn bộ Dashboard, bản đồ, điểm hay xảy ra
          TNGT, so sánh cùng kỳ và báo cáo. Khi cập nhật, phần mềm tự <b>rà soát và gộp</b>: vụ mới
          được thêm vào, vụ đã có (cùng thời gian, tuyến, lý trình) được <b>giữ nguyên bản cũ</b> và
          chỉ bổ sung các ô còn trống; không xóa số liệu cũ, nạp lại cùng file không làm trùng.
        </p>
        {role === "ADMIN" && <MonthlyImport />}
        <div id="importLog" className="mt-3">
          <MonthlyImportLog />
        </div>
      </div>
      <div className="card mt-3">
        <h3 className="font-bold mb-2">Các kỳ báo cáo đã cập nhật</h3>
        <div className="overflow-auto" style={{ maxHeight: "420px" }}>
          <table className="t" id="reportList">
            <MonthlyRows />
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-2">
          “Đối chiếu tổng” so sánh số vụ, người chết, người bị thương mà phần mềm đọc được với các ô
          tổng trong chính file báo cáo.
        </p>
      </div>
    </section>
  );
}

function MonthlyImport() {
  const [error, setError] = useState("");
  async function importFile(e) {
    setError("");
    try {
      const [{ withExcelImport }, { onMonthlyFile }] = await Promise.all([
        import("../runtime/excel/importSession.js"),
        import("../runtime/excel/monthlyImport.js"),
      ]);
      if (e.target.isConnected)
        await withExcelImport(
          () => onMonthlyFile(e),
          false,
          [...e.target.files].map((f) => f.name),
        );
    } catch (err) {
      setError(err.message);
      e.target.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="lbl" style={{ display: "inline", margin: "0" }}>
        Văn phòng (nếu file không ghi rõ):
      </span>
      <select id="mOffice" className="inp" style={{ width: "auto" }}>
        <option value="">Tự nhận từ file</option>
        <OfficeOptions />
      </select>
      <input
        type="file"
        id="impMonthly"
        onChange={importFile}
        accept=".xlsx,.xls"
        multiple
        className="text-sm"
      />
      <DuplicatePolicyField />{" "}
      <div id="monthlyMsg" hidden={Boolean(error)} className="text-sm" role="status">
        <Feedback id="monthlyMsg" />
      </div>
      {error && (
        <span role="alert" className="text-sm text-red-700">
          Lỗi nhập báo cáo: {error}
        </span>
      )}
    </div>
  );
}

export { renderMonthly as render };
