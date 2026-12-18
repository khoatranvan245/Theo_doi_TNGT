import { ImportReviewRows } from "../excel/ImportReviewRows.jsx";
export default function ExcelDialogs() {
  return (
    <>
      <dialog id="importRoutesDialog" aria-labelledby="importRoutesTitle">
        <form method="dialog">
          <h2 id="importRoutesTitle" className="font-bold text-lg text-amber-800" />
          <p className="text-sm">
            Kiểm tra tuyến và chọn Văn phòng QLĐB cho các dòng còn thiếu. Nếu để trống Văn phòng, hệ
            thống sẽ tra lại theo tuyến và lý trình khi bạn tiếp tục. Dòng thiếu tên tuyến hợp lệ sẽ
            chuyển vào danh sách lỗi.
          </p>
          <div className="overflow-auto">
            <table className="t">
              <thead>
                <tr>
                  <th>Sheet</th>
                  <th>Dòng Excel</th>
                  <th>Ngày giờ</th>
                  <th>Lý trình</th>
                  <th>Tuyến trong tệp</th>
                  <th>Tuyến đúng</th>
                  <th>Văn phòng QLĐB</th>
                </tr>
              </thead>
              <tbody id="importRoutesRows">
                <ImportReviewRows />
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn" value="cancel">
              Hủy nhập
            </button>
            <button className="btn orange" value="apply">
              Tiếp tục nhập
            </button>
          </div>
        </form>
      </dialog>
      <dialog
        id="excelLoading"
        onCancel={(e) => e.preventDefault()}
        aria-labelledby="excelLoadingStatus"
      >
        <div className="loading-spinner" aria-hidden="true" />{" "}
        <strong id="excelLoadingStatus" role="status">
          Đang xử lý file…
        </strong>
        <p>Vui lòng giữ trang này mở cho đến khi hoàn tất.</p>
      </dialog>
    </>
  );
}
