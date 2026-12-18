import { routeRowFormView, closeRouteRow } from "../runtime/routes/editor.js";
import {
  routeCleanupView,
  closeRouteWipe,
  openRouteWipe,
  routeWipeRestore,
  renderRouteWipeRestoreButton,
} from "../runtime/routes/cleanup.js";
import { Feedback } from "../components/excel/Feedback.jsx";
import { DetailDialog } from "../components/dialogs/DetailDialog.jsx";
import { RouteRowForm } from "../components/routes/RouteRowForm.jsx";
import { RouteCleanup } from "../components/routes/RouteCleanup.jsx";
import { ExcelHistory, RouteSheets, RouteNames } from "../components/routes/RouteTables.jsx";
import { showExcelHistory, renderRoutes } from "../runtime/routes/table.js";
import { toast } from "../runtime/core/format.js";
import { exportRouteData } from "../runtime/routes/controls.js";
import { openRouteFix } from "../runtime/routes/fixes.js";
import { backupJSON } from "../runtime/handlers.js";

import OfficeOptions from "../components/OfficeOptions.jsx";

export default function RouteDataPage() {
  return (
    <section id="tab-routes" className="tab">
      <div className="card">
        <h2 className="font-bold">Số liệu tuyến đường (nạp từ file Excel)</h2>
        <p className="text-sm text-slate-600 mb-2">
          Phần mềm đã <b>nạp sẵn số liệu tuyến của Văn phòng QLĐB III.1</b> (file VP_1_1.xlsx: sheet
          “Thông tin đoạn tuyến Văn phòng”, 277 đoạn, đủ 94 cột). Có thể nạp thêm file của Văn phòng
          khác: chọn Văn phòng rồi chọn file – phần mềm đọc <b>toàn bộ sheet, dòng, cột</b> và không
          lược bỏ. Chọn cột tương ứng (tên tuyến, lý trình, tọa độ, tên đoạn…) để vẽ tuyến lên bản
          đồ và phân loại BOT / quản lý trực tiếp theo lý trình.
        </p>
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 mb-2">
          Trước khi nhập dữ liệu, hãy sao lưu dữ liệu hiện có:{" "}
          <button type="button" className="underline font-semibold" onClick={() => backupJSON()}>
            Sao lưu ngay (JSON)
          </button>
          .
        </p>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="lbl" style={{ display: "inline", margin: "0" }}>
            Thuộc Văn phòng:
          </span>
          <select id="impOffice" className="inp" style={{ width: "auto" }}>
            <option value="auto">Tự nhận từ tên file / nội dung</option>
            <OfficeOptions />
            <option value="">Không gán</option>
          </select>
          <input
            type="file"
            id="impRoutes"
            onChange={importFile}
            accept=".xlsx,.xls,.csv"
            className="text-sm"
          />
          <button className="btn red" onClick={() => openRouteWipe()}>
            Xóa toàn bộ thông tin tuyến đường
          </button>
          <button
            id="rtwRestoreBtn"
            className="btn gray"
            style={{ display: "none" }}
            onClick={() => routeWipeRestore()}
          >
            Khôi phục thông tin tuyến vừa xóa
          </button>
          <button className="btn" onClick={() => openRouteFix()}>
            Đối chiếu tên tuyến với dữ liệu vụ
          </button>
          <button className="btn green" onClick={() => exportRouteData()}>
            Xuất lại toàn bộ ra Excel
          </button>
          <div id="routeMsg" className="text-sm w-full" role="status">
            <Feedback id="routeMsg" />
          </div>
        </div>
        <details id="excelHistory" className="mt-3" onToggle={() => showExcelHistory()}>
          <summary className="cursor-pointer font-semibold">
            Lịch sử nhập Excel (100 lần gần nhất)
          </summary>
          <div id="excelHistoryRows" className="scroll mt-2" aria-live="polite">
            <ExcelHistory />
          </div>
        </details>
        <div id="routeNameList" className="mt-3">
          <RouteNames />
        </div>
        <div id="routeSheets" className="mt-3">
          <RouteSheets />
        </div>
      </div>

      <DetailDialog
        view={routeRowFormView}
        id="routeRowModal"
        bodyId="routeRowBody"
        onDismiss={closeRouteRow}
      >
        <RouteRowForm />
      </DetailDialog>
      <DetailDialog
        view={routeCleanupView}
        id="rtwModal"
        bodyId="rtwBody"
        maxWidth={700}
        onDismiss={closeRouteWipe}
      >
        <RouteCleanup />
      </DetailDialog>
    </section>
  );
}

async function importFile(event) {
  try {
    const { onRouteFile } = await import("../runtime/events.js");
    if (event.target.isConnected) await onRouteFile(event);
  } catch (error) {
    event.target.value = "";
    toast(error.message);
  }
}

export function render() {
  renderRouteWipeRestoreButton();
  renderRoutes();
}
