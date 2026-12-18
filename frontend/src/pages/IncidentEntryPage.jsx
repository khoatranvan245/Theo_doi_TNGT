import { Feedback } from "../components/excel/Feedback.jsx";
import { entryForm, initForm } from "../runtime/incidents/entry.js";
import { toast } from "../runtime/core/format.js";
import DuplicatePolicyField from "../components/DuplicatePolicyField.jsx";

import { downloadTemplate } from "../runtime/handlers.js";
import IncidentForm from "../components/incidents/IncidentForm.jsx";

export default function IncidentEntryPage({ role }) {
  return (
    <section id="tab-entry" className="tab">
      <IncidentForm form={entryForm} />
      <div className="card mt-3">
        <h3 className="font-bold mb-2">Nhập hàng loạt từ Excel</h3>
        <div className="flex flex-wrap gap-2 items-center">
          <button className="btn gray" onClick={() => downloadTemplate()}>
            Tải file mẫu
          </button>
          <input
            type="file"
            id="impInc"
            onChange={importFile}
            accept=".xlsx,.xls,.csv"
            className="text-sm"
          />
          <span className="text-xs text-slate-500">
            Các cột theo file mẫu; ngày giờ dạng 2026-11-07 14:30.
          </span>
          {role === "ADMIN" && <DuplicatePolicyField id="impIncPolicyLabel" />}
        </div>
        <p id="impIncPolicyHint" className="text-xs text-slate-500 mt-1">
          {role === "EMPLOYEE" ? (
            "Nhân viên chỉ thêm vụ mới; vụ đã có được giữ nguyên, không cập nhật hoặc xóa."
          ) : (
            <>
              Phần mềm tự rà soát: vụ mới được <b>thêm vào</b>; vụ đã có (cùng thời gian, tuyến, lý
              trình) được <b>giữ nguyên bản cũ</b>, chỉ bổ sung các ô còn trống; không xóa dữ liệu
              cũ. Hỗ trợ ngày giờ dạng 07/11/2026 14:30, 2026-11-07 14:30 hoặc số ngày của Excel; lý
              trình dạng Km1205+500 hoặc tách 2 cột Km và m; tên tuyến QL1, QL.1, QL1A đều được nhận
              về tên tuyến chuẩn.
            </>
          )}
        </p>
        <div id="impIncMsg" className="text-sm mt-2" role="status">
          <Feedback id="impIncMsg" />
        </div>
      </div>
    </section>
  );
}

export { initForm as init };

async function importFile(event) {
  try {
    const { onIncidentFile } = await import("../runtime/excel/importIncidents.js");
    if (event.target.isConnected) await onIncidentFile(event);
  } catch (error) {
    event.target.value = "";
    toast(error.message);
  }
}
