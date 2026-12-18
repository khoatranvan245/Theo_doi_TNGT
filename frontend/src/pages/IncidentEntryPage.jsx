import { Feedback } from "../components/excel/Feedback.jsx";
import { CAUSES, VEHICLES } from "../runtime/core/constants.js";
import { clearForm, fillCoords, saveIncident, initForm } from "../runtime/incidents/entry.js";
import { toast } from "../runtime/core/format.js";
import DuplicatePolicyField from "../components/DuplicatePolicyField.jsx";

import { downloadTemplate } from "../runtime/handlers.js";
import OfficeOptions from "../components/OfficeOptions.jsx";

export default function IncidentEntryPage({ role }) {
  return (
    <section id="tab-entry" className="tab">
      <div className="card">
        <h2 className="font-bold mb-3" id="entryTitle">
          Nhập vụ TNGT mới
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <span className="lbl">Ngày giờ xảy ra *</span>
            <input type="datetime-local" id="e-datetime" className="inp" />
          </div>
          <div>
            <span className="lbl">Tuyến đường *</span>
            <input list="routeList" id="e-route" className="inp" placeholder="QL1A, QL14, CT..." />
          </div>
          <div>
            <span className="lbl">Loại đường</span>
            <select id="e-routeType" className="inp">
              <option>QL</option>
              <option>Cao tốc</option>
            </select>
          </div>
          <div>
            <span className="lbl">Văn phòng QLĐB *</span>
            <select id="e-office" className="inp">
              <OfficeOptions />
            </select>
          </div>
          <div>
            <span className="lbl">Hình thức quản lý tuyến</span>
            <select id="e-mgmt" className="inp">
              <option value="">Tự động theo danh mục tuyến</option>
              <option>Quản lý trực tiếp</option>
              <option>BOT / Nhà đầu tư / DN dự án</option>
            </select>
          </div>
          <div>
            <span className="lbl">Dự án / Nhà đầu tư (nếu có)</span>
            <input id="e-project" className="inp" placeholder="VD: Dự án BOT ..." />
          </div>
          <div>
            <span className="lbl">Lý trình – Km *</span>
            <input type="number" id="e-km" className="inp" min="0" />
          </div>
          <div>
            <span className="lbl">Lý trình – m (0-999)</span>
            <input type="number" id="e-m" className="inp" min="0" max="999" defaultValue="0" />
          </div>
          <div>
            <span className="lbl">Vĩ độ (Lat)</span>
            <input
              type="number"
              step="any"
              id="e-lat"
              className="inp"
              placeholder="tự tính nếu để trống"
            />
          </div>
          <div>
            <span className="lbl">Kinh độ (Long)</span>
            <input
              type="number"
              step="any"
              id="e-lng"
              className="inp"
              placeholder="tự tính nếu để trống"
            />
          </div>
          <div>
            <span className="lbl">Số người chết</span>
            <input type="number" id="e-deaths" className="inp" min="0" defaultValue="0" />
          </div>
          <div>
            <span className="lbl">Số người bị thương</span>
            <input type="number" id="e-injured" className="inp" min="0" defaultValue="0" />
          </div>
          <div>
            <span className="lbl">Mức độ (gợi ý tự động, có thể sửa)</span>
            <select id="e-level" className="inp">
              <option>Ít nghiêm trọng</option>
              <option>Nghiêm trọng</option>
              <option>Rất nghiêm trọng</option>
              <option>Đặc biệt nghiêm trọng</option>
            </select>
          </div>
          <div>
            <span className="lbl">Nguyên nhân</span>
            <select id="e-cause" className="inp">
              {CAUSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <span className="lbl">Hiện trạng mặt đường</span>
            <select id="e-road" className="inp">
              <option>Tốt</option>
              <option>Hư hỏng</option>
            </select>
          </div>
          <div>
            <span className="lbl">Hệ thống ATGT</span>
            <select id="e-atgt" className="inp">
              <option>Đầy đủ</option>
              <option>Thiếu biển báo</option>
              <option>Thiếu vạch sơn</option>
              <option>Thiếu hộ lan</option>
              <option>Thiếu gờ giảm tốc / chiếu sáng</option>
              <option>Khác</option>
            </select>
          </div>
          <div className="col-span-2 md:col-span-2">
            <span className="lbl">Nguyên nhân do kết cấu hạ tầng đường bộ? (khoản 3 Điều 14)</span>
            <select id="e-infra" className="inp">
              <option value="">Chưa xác định (tính vào phân loại)</option>
              <option value="yes">Có – do kết cấu hạ tầng</option>
              <option value="no">Không – loại khỏi phân loại</option>
            </select>
          </div>
          <div className="col-span-2 md:col-span-2">
            <span className="lbl">Loại phương tiện liên quan</span>
            <div id="e-vehicles" className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
              {VEHICLES.map((v) => (
                <label key={v} className="flex items-center gap-1">
                  <input type="checkbox" value={v} /> {v}
                </label>
              ))}
            </div>
          </div>
          <div className="col-span-2 md:col-span-4">
            <span className="lbl">
              Diễn biến (để trống sẽ tự sinh từ thời gian, lý trình, phương tiện, hiện trạng cầu
              đường)
            </span>
            <textarea id="e-narr" rows="3" className="inp" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <button className="btn green" onClick={() => saveIncident()}>
            Lưu vụ TNGT
          </button>
          <button className="btn gray" onClick={() => clearForm()}>
            Làm mới biểu mẫu
          </button>
          <button className="btn" onClick={() => fillCoords()}>
            Tự tính tọa độ từ lý trình
          </button>
          <span id="entryMsg" className="text-sm self-center" role="status">
            <Feedback id="entryMsg" />
          </span>
        </div>
      </div>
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
