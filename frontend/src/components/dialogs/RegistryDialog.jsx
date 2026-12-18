import { saveRegEdit, closeRegEdit } from "../../runtime/routes/registry.js";
import OfficeOptions from "../OfficeOptions.jsx";

export default function RegistryDialog() {
  return (
    <div
      id="regModal"
      className="hidden fixed inset-0 z-[4000] flex items-start justify-center overflow-auto p-4"
      style={{ background: "rgba(15, 23, 42, 0.55)" }}
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl p-4 mt-6">
        <h3 id="rmTitle" className="font-bold text-lg mb-3">
          Sửa tuyến đường / đoạn tuyến
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="col-span-2 md:col-span-3">
            <span className="lbl">Tên tuyến đường (hiển thị trong thống kê) *</span>
            <input id="rm-route" className="inp" list="routeList" />
          </div>
          <div className="col-span-2">
            <span className="lbl">Tuyến chung (Tên cao tốc / quốc lộ)</span>
            <input id="rm-road" className="inp" />
          </div>
          <div>
            <span className="lbl">Văn phòng QLĐB</span>
            <select id="rm-office" className="inp">
              <OfficeOptions />
            </select>
          </div>
          <div className="col-span-2">
            <span className="lbl">Hình thức quản lý</span>
            <select id="rm-mgmt" className="inp">
              <option>Quản lý trực tiếp</option>
              <option>BOT / Nhà đầu tư / DN dự án</option>
            </select>
          </div>
          <div className="col-span-2 md:col-span-1">
            <span className="lbl">Tính vào chiều dài tuyến</span>
            <select id="rm-main" className="inp">
              <option value="1">Có (tuyến chính)</option>
              <option value="0">Không (đường nhánh, nút giao)</option>
            </select>
          </div>
          <div className="col-span-2 md:col-span-3">
            <span className="lbl">Dự án / Nhà đầu tư / Doanh nghiệp dự án</span>
            <input id="rm-project" className="inp" />
          </div>
          <div>
            <span className="lbl">Lý trình từ (Km)</span>
            <input id="rm-kmFrom" className="inp" inputMode="decimal" />
          </div>
          <div>
            <span className="lbl">Lý trình đến (Km)</span>
            <input id="rm-kmTo" className="inp" inputMode="decimal" />
          </div>
          <div>
            <span className="lbl">Chiều dài (km)</span>
            <input id="rm-len" className="inp" inputMode="decimal" />
          </div>
          <div className="col-span-2 md:col-span-3">
            <span className="lbl">Tên đoạn / mô tả</span>
            <input id="rm-label" className="inp" />
          </div>
          <div className="col-span-2 md:col-span-3">
            <span className="lbl">Ghi chú</span>
            <textarea id="rm-note" rows="2" className="inp" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm mt-3">
          <input type="checkbox" id="rm-apply" /> Áp dụng hình thức quản lý mới cho các vụ TNGT đã
          nhập thuộc đoạn này
        </label>
        <p id="rm-info" className="text-xs text-slate-500 mt-1" />
        <div className="flex gap-2 mt-4">
          <button className="btn green" onClick={() => saveRegEdit()}>
            Lưu thay đổi
          </button>
          <button className="btn gray" onClick={() => closeRegEdit()}>
            Hủy
          </button>
        </div>
      </div>
    </div>
  );
}
