import { S } from "../../runtime/core/state.js";
import { UNK_ROUTE } from "../../runtime/routes/summaryActions.js";
import { routeCleanupView, routeWipe, closeRouteWipe } from "../../runtime/routes/cleanup.js";

export function RouteCleanup() {
  const data = routeCleanupView.useValue();
  if (!data) return null;
  const { nInc, offs } = data;
  return (
    <>
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3 className="font-bold text-red-700">
          Xóa toàn bộ thông tin tuyến đường của các Văn phòng
        </h3>
        <button className="btn gray" onClick={() => closeRouteWipe()}>
          Đóng
        </button>
      </div>
      <p className="text-sm mb-2">
        Sẽ xóa thông tin tuyến đường ở <b>tất cả các nơi trong phần mềm</b>, để anh/chị nạp lại số
        liệu tuyến mới:
      </p>
      <ul className="text-sm list-disc pl-5 mb-2 space-y-1">
        <li>
          Số liệu tuyến đã nạp từ Excel (tab “Tuyến đường (Excel)”): <b>{S.routeSheets.length}</b>{" "}
          sheet
        </li>
        <li>
          Danh mục tuyến và phân loại quản lý trực tiếp / BOT-DNDA: <b>{S.routeReg.length}</b> đoạn
          ({offs})
        </li>
        <li>
          Danh sách đoạn tuyến của doanh nghiệp dự án lấy từ báo cáo tháng:{" "}
          <b>{S.companies.length}</b> DNDA
        </li>
        <li>Các lựa chọn đã ghi nhớ về tuyến (đối chiếu / gán tên tuyến, sheet đã xóa)</li>
      </ul>
      <label className="flex gap-2 items-start text-sm mb-2">
        <input type="checkbox" id="rtwInc" />
        <span>
          Cũng xóa <b>tên tuyến</b> ghi trong các vụ TNGT (đặt thành “{UNK_ROUTE}”). Mặc định{" "}
          <b>không</b> chọn: giữ tên tuyến trong {nInc} vụ để khi nạp lại số liệu tuyến, các vụ tự
          khớp lại. Không vụ nào bị xóa; ngày giờ, lý trình, người chết / bị thương giữ nguyên.
        </span>
      </label>
      <p className="text-xs text-slate-600 mb-2">
        Giữ nguyên: các vụ TNGT, báo cáo tháng, hồ sơ xử lý và toàn bộ cài đặt. Sau khi xóa, các vụ
        chưa khớp tuyến sẽ nằm ở “Chưa phân loại” cho đến khi nạp lại số liệu tuyến. Phần mềm giữ
        một bản trong “thùng rác” để khôi phục nếu xóa nhầm.
      </p>
      <p className="text-sm mt-2">
        Gõ chữ <b>XÓA</b> để xác nhận:{" "}
        <input
          id="rtwConfirm"
          className="inp"
          style={{ width: "120px", display: "inline-block" }}
          autoComplete="off"
        />
      </p>
      <div className="mt-3 flex gap-2">
        <button className="btn red" onClick={() => routeWipe()}>
          Xóa thông tin tuyến đường
        </button>
        <button className="btn gray" onClick={() => closeRouteWipe()}>
          Hủy
        </button>
      </div>
    </>
  );
}
