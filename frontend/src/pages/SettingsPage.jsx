import { RegistryRows, RegistryCount } from "../components/settings/RegistryRows.jsx";
import { wipeAll } from "../runtime/handlers.js";
import { resetCfg, saveSettings, syncInjuryLimit, loadSettingsForm } from "../runtime/settings.js";
import {
  addReg,
  applyRegFromExcel,
  clearReg,
  exportReg,
  regFilter,
  renderReg,
} from "../runtime/routes/registry.js";
import { backupJSON, restoreBackup } from "../runtime/backup.js";

import AccountManagement from "../components/settings/AccountManagement.jsx";
import RegistryDialog from "../components/dialogs/RegistryDialog.jsx";
import OfficeOptions from "../components/OfficeOptions.jsx";

export default function SettingsPage() {
  return (
    <section id="tab-settings" className="tab">
      <div className="grid grid-cols-1 gap-3">
        <div className="card">
          <h2 className="font-bold mb-2">Thông tin báo cáo</h2>
          <div className="space-y-2">
            <div>
              <span className="lbl">Cơ quan chủ quản</span>
              <input id="s-orgParent" className="inp" />
            </div>
            <div>
              <span className="lbl">Đơn vị ban hành</span>
              <input id="s-orgName" className="inp" />
            </div>
            <div>
              <span className="lbl">Số, ký hiệu</span>
              <input id="s-docNo" className="inp" />
            </div>
            <div>
              <span className="lbl">Địa danh</span>
              <input id="s-place" className="inp" />
            </div>
            <div>
              <span className="lbl">Chức danh người ký</span>
              <input id="s-signer" className="inp" />
            </div>
            <div>
              <span className="lbl">Họ tên người ký</span>
              <input id="s-signerName" className="inp" />
            </div>
          </div>
          <h2 className="font-bold mt-4 mb-1">
            Tiêu chí phân loại Điểm hay xảy ra TNGT và Điểm tiềm ẩn TNGT
          </h2>
          <p className="text-xs text-slate-500 mb-2">
            Theo Điều 14 Thông tư 41/2024/TT-BGTVT (được sửa đổi bởi Thông tư 72/2025/TT-BXD). Quét
            dữ liệu TNGT trên từng đoạn tuyến của từng Văn phòng.
          </p>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div>
              <span className="lbl">Độ dài đoạn tuyến quét (Thông tư không quy định)</span>
              <select id="s-segLen" className="inp">
                <option value="0.5">500 m</option>
                <option value="1">1.000 m</option>
              </select>
            </div>
            <div>
              <span className="lbl">Thời gian quét dữ liệu (tháng gần nhất)</span>
              <input type="number" min="1" id="s-months" className="inp" />
            </div>
          </div>
          <div className="border border-red-200 bg-red-50 rounded-lg p-2 mb-2 text-sm leading-8">
            <b style={{ color: "#b91c1c" }}>Điểm hay xảy ra TNGT</b> (khoản 1 Điều 14) – trong thời
            gian quét, xảy ra một trong các trường hợp:
            <br /> a) Xảy ra{" "}
            <input
              type="number"
              min="0"
              id="s-bdDeathCases"
              className="inp"
              style={{ width: "52px", display: "inline-block", padding: "2px 6px" }}
            />{" "}
            vụ TNGT đều có người chết;
            <br /> b) Xảy ra{" "}
            <input
              type="number"
              min="0"
              id="s-bdTotal"
              className="inp"
              style={{ width: "52px", display: "inline-block", padding: "2px 6px" }}
            />{" "}
            vụ TNGT trở lên, trong đó có{" "}
            <input
              type="number"
              min="0"
              id="s-bdTotalDeath"
              className="inp"
              style={{ width: "52px", display: "inline-block", padding: "2px 6px" }}
            />{" "}
            vụ có người chết;
            <br /> c) Xảy ra{" "}
            <input
              type="number"
              min="0"
              id="s-bdInjOnly"
              onChange={syncInjuryLimit}
              className="inp"
              style={{ width: "52px", display: "inline-block", padding: "2px 6px" }}
            />{" "}
            vụ TNGT trở lên, nhưng chỉ có người bị thương.
          </div>
          <div className="border border-orange-200 bg-orange-50 rounded-lg p-2 mb-2 text-sm leading-8">
            <b style={{ color: "#c2410c" }}>Điểm tiềm ẩn TNGT</b> (khoản 2 Điều 14) – một trong các
            trường hợp:
            <br /> a) Trong thời gian quét: xảy ra{" "}
            <input
              type="number"
              min="0"
              id="s-ptCollision"
              className="inp"
              style={{ width: "52px", display: "inline-block", padding: "2px 6px" }}
            />{" "}
            vụ va chạm trở lên (vụ không có người chết, không có người bị thương); hoặc có ít nhất{" "}
            <input
              type="number"
              min="0"
              id="s-ptDeath"
              className="inp"
              style={{ width: "52px", display: "inline-block", padding: "2px 6px" }}
            />{" "}
            vụ TNGT có người chết; hoặc có từ{" "}
            <input
              type="number"
              min="0"
              id="s-ptInjMin"
              className="inp"
              style={{ width: "52px", display: "inline-block", padding: "2px 6px" }}
            />{" "}
            vụ nhưng ít hơn <output id="s-ptInjLimit" htmlFor="s-bdInjOnly" className="font-bold" />{" "}
            vụ TNGT chỉ có người bị thương (cận trên theo mục c ở trên, nhập 0 ở cận dưới để tắt);
            <br /> b) Hiện trạng công trình đường bộ, tổ chức giao thông, môi trường có yếu tố gây
            mất ATGT (ghi nhận trong dữ liệu: hệ thống ATGT khác “Đầy đủ”, mặt đường “Hư hỏng” hoặc
            đã xác định do hạ tầng):{" "}
            <select
              id="s-ptInfra"
              className="inp"
              style={{ width: "auto", display: "inline-block", padding: "2px 6px" }}
            >
              <option value="1">Bật</option>
              <option value="0">Tắt</option>
            </select>
          </div>
          <div className="border rounded-lg p-2 mb-2 text-sm leading-8">
            <b>Khoản 3 Điều 14</b> – loại trừ vụ không do kết cấu hạ tầng: xác định từng vụ ở tab
            “Điểm hay xảy ra TNGT” (mục Rà soát) hoặc khi nhập vụ. Tự động loại các vụ có nguyên
            nhân “Do người điều khiển” / “Do phương tiện” (theo kết luận ghi trong báo cáo):{" "}
            <select
              id="s-excludeNonInfra"
              className="inp"
              style={{ width: "auto", display: "inline-block", padding: "2px 6px" }}
            >
              <option value="1">Bật</option>
              <option value="0">Tắt</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button className="btn mt-1" onClick={() => saveSettings()}>
              Lưu cài đặt
            </button>
            <button className="btn gray mt-1" onClick={() => resetCfg()}>
              Khôi phục mặc định
            </button>
          </div>
        </div>
      </div>
      <div className="card mt-3">
        <h2 className="font-bold mb-2">Dữ liệu</h2>
        <div className="flex flex-wrap gap-2">
          <button className="btn gray" onClick={() => backupJSON()}>
            Sao lưu (JSON)
          </button>
          <label className="btn gray cursor-pointer">
            Phục hồi (JSON)
            <input
              type="file"
              id="restoreFile"
              onChange={restoreBackup}
              accept=".json"
              className="hidden"
            />
          </label>
          <button className="btn red" onClick={() => wipeAll()}>
            Xóa toàn bộ vụ TNGT
          </button>
        </div>
      </div>
      <div className="card mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h2 className="font-bold">Danh mục tuyến theo Văn phòng QLĐB và hình thức quản lý</h2>
          <div className="flex gap-2 flex-wrap">
            <button className="btn" onClick={() => addReg()}>
              + Thêm tuyến
            </button>
            <button className="btn green" onClick={() => applyRegFromExcel()}>
              Lấy từ file Excel tuyến
            </button>
            <button className="btn red" onClick={() => clearReg()}>
              Xóa danh mục
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-500 mb-2">
          Khai báo mỗi tuyến/đoạn tuyến thuộc Văn phòng nào và do ai quản lý (trực tiếp hay BOT/Nhà
          đầu tư/DN dự án). Một tuyến có thể xuất hiện nhiều dòng nếu đi qua địa phận nhiều Văn
          phòng.
        </p>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <input
            id="regSearch"
            onChange={(e) => {
              regFilter.q = e.target.value;
              renderReg();
            }}
            className="inp"
            style={{ width: "260px" }}
            placeholder="Tìm tuyến, dự án, tên đoạn…"
          />
          <select
            id="regOffice"
            onChange={(e) => {
              regFilter.office = e.target.value;
              renderReg();
            }}
            className="inp"
            style={{ width: "auto" }}
          >
            <option value="">Tất cả Văn phòng</option>
            <OfficeOptions />
          </select>{" "}
          <RegistryCount />
          <button className="btn gray ml-auto" onClick={() => exportReg()}>
            Xuất danh mục ra Excel
          </button>
        </div>
        <div className="scroll" style={{ maxHeight: "520px" }}>
          <table className="t" id="regTable">
            <RegistryRows />
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Sửa trực tiếp trên bảng (tự lưu) hoặc bấm “Sửa” để chỉnh đầy đủ mọi trường. Dòng đã chỉnh
          sửa có nền vàng nhạt và được giữ nguyên khi cập nhật phần mềm / nạp lại số liệu tuyến. Đổi
          tên tuyến hoặc dự án sẽ tự cập nhật các vụ TNGT đã nhập thuộc đoạn đó.
        </p>
      </div>
      <AccountManagement />
      <RegistryDialog />
    </section>
  );
}

export function init() {
  loadSettingsForm();
}

export { renderReg as render };
