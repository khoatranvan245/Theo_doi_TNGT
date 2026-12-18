import { S } from "../../runtime/core/state.js";
import { IS_ADMIN } from "../../runtime/core/access.js";
import { cleanupFormView, closeWipeAll, openWipeAll, wipeAllData } from "../../runtime/cleanup.js";
import { useState } from "react";
import { DetailDialog } from "../dialogs/DetailDialog.jsx";
import { shouldPromptCleanup, dismissWipeBanner } from "../../runtime/dashboard/wipeBanner.js";

export function DataCleanup() {
  const [dismissed, setDismissed] = useState(false);
  if (!IS_ADMIN || dismissed || !shouldPromptCleanup()) return null;
  return (
    <>
      <div id="wipeBanner">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm">
            <b>Xóa dữ liệu cũ để nhập mới lại:</b> trong máy này đang có dữ liệu cũ. Bấm nút bên
            cạnh để chọn và xóa (có tự sao lưu trước khi xóa).
          </div>
          <div className="flex gap-2">
            <button className="btn red" onClick={() => openWipeAll()}>
              Xóa dữ liệu…
            </button>
            <button
              className="btn gray"
              onClick={() => {
                dismissWipeBanner();
                setDismissed(true);
              }}
            >
              Để sau
            </button>
          </div>
        </div>
      </div>
      <DetailDialog
        view={cleanupFormView}
        id="wipeModal"
        bodyId="wipeBody"
        onDismiss={closeWipeAll}
      >
        <CleanupForm />
      </DetailDialog>
    </>
  );
}
export function CleanupForm() {
  const data = cleanupFormView.useValue();
  if (!data) return null;
  const { n } = data;
  return (
    <>
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3 className="font-bold text-red-700">Xóa toàn bộ dữ liệu để nhập mới lại</h3>
        <button className="btn gray" onClick={() => closeWipeAll()}>
          Đóng
        </button>
      </div>
      <p className="text-sm mb-2">
        Chọn các nhóm dữ liệu cần xóa. Việc xóa <b>không hoàn tác</b> được; phần mềm tự tải về một
        bản sao lưu (.json) trước khi xóa nếu để chọn mục sao lưu.
      </p>
      <div className="space-y-1 text-sm">
        <label className="flex gap-2 items-start">
          <input type="checkbox" id="wInc" defaultChecked />
          <span>
            Vụ TNGT đã nhập (<b>{n}</b> vụ)
          </span>
        </label>
        <label className="flex gap-2 items-start">
          <input type="checkbox" id="wRep" defaultChecked />
          <span>
            Nhật ký báo cáo tháng và danh sách doanh nghiệp dự án (<b>{S.reports.length}</b> kỳ,{" "}
            <b>{S.companies.length}</b> DNDA)
          </span>
        </label>
        <label className="flex gap-2 items-start">
          <input type="checkbox" id="wRoute" defaultChecked />
          <span>
            Số liệu tuyến đường và Danh mục tuyến (<b>{S.routeReg.length}</b> đoạn,{" "}
            <b>{S.routeSheets.length}</b> sheet)
          </span>
        </label>
        <label className="flex gap-2 items-start">
          <input type="checkbox" id="wHandling" defaultChecked />
          <span>
            Hồ sơ xử lý điểm hay xảy ra TNGT (<b>{S.handling.length}</b> hồ sơ)
          </span>
        </label>
        <label className="flex gap-2 items-start">
          <input type="checkbox" id="wRules" defaultChecked />
          <span>Các lựa chọn đã ghi nhớ (gán tên tuyến, quy tắc đối chiếu, sheet đã xóa)</span>
        </label>
        <label className="flex gap-2 items-start">
          <input type="checkbox" id="wSet" />
          <span>
            Cả phần Cài đặt (tên đơn vị, số công văn, ngưỡng điểm hay xảy ra TNGT) – đưa về mặc định
          </span>
        </label>
        <label className="flex gap-2 items-start">
          <input type="checkbox" id="wBackup" defaultChecked />
          <span>Tự tải bản sao lưu (.json) trước khi xóa</span>
        </label>
      </div>
      {S.settings.gsUrl ? (
        <p className="text-xs text-amber-800 mt-2">
          Đang kết nối backend: xóa ở đây <b>không xóa</b> dữ liệu trên backend; lần ghi đồng bộ
          tiếp theo có thể ghi đè dữ liệu.
        </p>
      ) : (
        ""
      )}{" "}
      <p className="text-sm mt-3">
        Gõ chữ <b>XÓA</b> để xác nhận:{" "}
        <input
          id="wipeConfirm"
          className="inp"
          style={{ width: "120px", display: "inline-block" }}
          autoComplete="off"
        />
      </p>
      <div className="mt-3 flex gap-2">
        <button className="btn red" onClick={() => wipeAllData()}>
          Xóa dữ liệu đã chọn
        </button>
        <button className="btn gray" onClick={() => closeWipeAll()}>
          Hủy
        </button>
      </div>
      <p className="text-xs text-slate-500 mt-2">
        Sau khi xóa: nạp file số liệu tuyến mới ở tab “Tuyến đường (Excel)”, rồi nhập vụ TNGT / báo
        cáo tháng mới.
      </p>
    </>
  );
}
