import { H_STATUS, H_STEPS } from "../../runtime/incidents/handlingOptions.js";
import { saveHandle, closeHandle } from "../../runtime/handlers.js";
export default function HandlingDialog() {
  return (
    <div
      id="handleModal"
      className="hidden fixed inset-0 z-[4000] flex items-start justify-center overflow-auto p-4"
      style={{ background: "rgba(15, 23, 42, 0.55)" }}
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl p-4 mt-6">
        <h3 className="font-bold text-lg">Theo dõi xử lý (Điều 15 Thông tư 41/2024/TT-BGTVT)</h3>
        <p id="hm-title" className="text-sm font-semibold text-blue-900 mb-3" />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="lbl">Trạng thái xử lý</span>
            <select id="hm-status" className="inp">
              {H_STATUS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <span className="lbl">Lộ trình / thời hạn hoàn thành khắc phục</span>
            <input type="date" id="hm-deadline" className="inp" />
          </div>
          <div className="col-span-2">
            <span className="lbl">Đơn vị chịu trách nhiệm xử lý</span>
            <input id="hm-resp" className="inp" />
          </div>
          <div className="col-span-2">
            <span className="lbl">Kiến nghị của cơ quan công an, tổ chức, cá nhân (nếu có)</span>
            <textarea id="hm-kn" rows="2" className="inp" />
          </div>
          <div className="col-span-2">
            <span className="lbl">Đề xuất giải pháp khắc phục</span>
            <textarea id="hm-solution" rows="3" className="inp" />
          </div>
          <div className="col-span-2">
            <span className="lbl">Các bước thực hiện</span>
            <div id="hm-steps" className="space-y-1">
              {H_STEPS.map(([id, t]) => (
                <label key={id} className="flex items-start gap-2 text-sm">
                  <input type="checkbox" data-s={id} className="mt-1" />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="col-span-2">
            <span className="lbl">Ghi chú</span>
            <textarea id="hm-note" rows="2" className="inp" />
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <button className="btn green" onClick={() => saveHandle()}>
            Lưu
          </button>
          <button className="btn gray" onClick={() => closeHandle()}>
            Hủy
          </button>
        </div>
      </div>
    </div>
  );
}
