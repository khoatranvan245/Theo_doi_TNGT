import { Feedback } from "../excel/Feedback.jsx";
import { CAUSES, VEHICLES } from "../../runtime/core/constants.js";
import OfficeOptions from "../OfficeOptions.jsx";

export default function IncidentForm({ form, onCancel, onSave, saving = false }) {
  const { fieldId, messageId } = form;
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold" id={fieldId("entryTitle")}>
          {onCancel ? "Chỉnh sửa vụ TNGT" : "Nhập vụ TNGT mới"}
        </h2>
        {onCancel && (
          <button aria-label="Đóng" className="text-2xl px-2" disabled={saving} onClick={onCancel}>×</button>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <span className="lbl">Ngày giờ xảy ra *</span>
          <input type="datetime-local" id={fieldId("e-datetime")} className="inp" />
        </div>
        <div>
          <span className="lbl">Tuyến đường *</span>
          <input list="routeList" id={fieldId("e-route")} className="inp" placeholder="QL1A, QL14, CT..." />
        </div>
        <div>
          <span className="lbl">Loại đường</span>
          <select id={fieldId("e-routeType")} className="inp">
            <option>QL</option>
            <option>Cao tốc</option>
          </select>
        </div>
        <div>
          <span className="lbl">Văn phòng QLĐB *</span>
          <select id={fieldId("e-office")} className="inp">
            <OfficeOptions />
          </select>
        </div>
        <div>
          <span className="lbl">Hình thức quản lý tuyến</span>
          <select id={fieldId("e-mgmt")} className="inp">
            <option value="">Tự động theo danh mục tuyến</option>
            <option>Quản lý trực tiếp</option>
            <option>BOT / Nhà đầu tư / DN dự án</option>
          </select>
        </div>
        <div>
          <span className="lbl">Dự án / Nhà đầu tư (nếu có)</span>
          <input id={fieldId("e-project")} className="inp" placeholder="VD: Dự án BOT ..." />
        </div>
        <div>
          <span className="lbl">Lý trình – Km *</span>
          <input type="number" id={fieldId("e-km")} className="inp" min="0" />
        </div>
        <div>
          <span className="lbl">Lý trình – m (0-999)</span>
          <input type="number" id={fieldId("e-m")} className="inp" min="0" max="999" defaultValue="0" />
        </div>
        <div>
          <span className="lbl">Vĩ độ (Lat)</span>
          <input
            type="number"
            step="any"
            id={fieldId("e-lat")}
            className="inp"
            placeholder="tự tính nếu để trống"
          />
        </div>
        <div>
          <span className="lbl">Kinh độ (Long)</span>
          <input
            type="number"
            step="any"
            id={fieldId("e-lng")}
            className="inp"
            placeholder="tự tính nếu để trống"
          />
        </div>
        <div>
          <span className="lbl">Số người chết</span>
          <input type="number" id={fieldId("e-deaths")} className="inp" min="0" defaultValue="0" />
        </div>
        <div>
          <span className="lbl">Số người bị thương</span>
          <input type="number" id={fieldId("e-injured")} className="inp" min="0" defaultValue="0" />
        </div>
        <div>
          <span className="lbl">Mức độ (gợi ý tự động, có thể sửa)</span>
          <select id={fieldId("e-level")} className="inp">
            <option>Ít nghiêm trọng</option>
            <option>Nghiêm trọng</option>
            <option>Rất nghiêm trọng</option>
            <option>Đặc biệt nghiêm trọng</option>
          </select>
        </div>
        <div>
          <span className="lbl">Nguyên nhân</span>
          <select id={fieldId("e-cause")} className="inp">
            {CAUSES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <span className="lbl">Hiện trạng mặt đường</span>
          <select id={fieldId("e-road")} className="inp">
            <option>Tốt</option>
            <option>Hư hỏng</option>
          </select>
        </div>
        <div>
          <span className="lbl">Hệ thống ATGT</span>
          <select id={fieldId("e-atgt")} className="inp">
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
          <select id={fieldId("e-infra")} className="inp">
            <option value="">Chưa xác định (tính vào phân loại)</option>
            <option value="yes">Có – do kết cấu hạ tầng</option>
            <option value="no">Không – loại khỏi phân loại</option>
          </select>
        </div>
        <div className="col-span-2 md:col-span-2">
          <span className="lbl">Loại phương tiện liên quan</span>
          <div id={fieldId("e-vehicles")} className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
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
          <textarea id={fieldId("e-narr")} rows="3" className="inp" />
        </div>
      </div>
      <div className={onCancel
        ? "sticky bottom-0 bg-white flex flex-wrap gap-2 py-3 mt-3 border-t"
        : "flex flex-wrap gap-2 mt-3"}>
        <button className="btn green" disabled={saving} onClick={onSave || form.saveIncident}>
          {saving ? "Đang lưu…" : onCancel ? "Lưu thay đổi" : "Lưu vụ TNGT"}
        </button>
        <button className="btn gray" disabled={saving} onClick={onCancel || form.clearForm}>
          {onCancel ? "Hủy" : "Làm mới biểu mẫu"}
        </button>
        <button className="btn" disabled={saving} onClick={form.fillCoords}>
          Tự tính tọa độ từ lý trình
        </button>
        <span id={messageId} className="text-sm self-center" role="status">
          <Feedback id={messageId} />
        </span>
      </div>
    </div>
  );
}
