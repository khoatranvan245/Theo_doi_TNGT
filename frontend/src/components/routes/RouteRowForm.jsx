import { S } from "../../runtime/core/state.js";
import { routeRowFormView, closeRouteRow, saveRouteRow } from "../../runtime/routes/editor.js";

export function RouteRowForm() {
  const data = routeRowFormView.useValue();
  if (!data) return null;
  const { isNew, sh, nInc, mapped, others, lab, hdr, row } = data;
  const inp = (c) => (
    <div key={c}>
      <span className="lbl">
        {lab[c] ? (
          <>
            <b>{lab[c]}</b>{" "}
          </>
        ) : (
          ""
        )}
        <span className="text-slate-400">{hdr[c] || "Cột " + (c + 1)}</span>
      </span>
      <input className="inp" id={`rr_${c}`} defaultValue={row[c] ?? ""} />
    </div>
  );
  return (
    <>
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3 className="font-bold">
          {isNew ? "Thêm dòng số liệu tuyến" : "Sửa dòng số liệu tuyến"} – {sh.file || ""} ›{" "}
          {sh.name}
        </h3>
        <button className="btn gray" onClick={() => closeRouteRow()}>
          Đóng
        </button>
      </div>
      <p className="text-xs text-slate-600 mb-2">
        Lưu xong, Danh mục tuyến, phân loại trực tiếp / BOT-DNDA, bản đồ, bộ lọc, Tổng quan và báo
        cáo tự cập nhật
        {nInc
          ? `; ${nInc} vụ TNGT thuộc đoạn này được đồng bộ tên tuyến / Văn phòng / dự án nếu có thay đổi`
          : ""}
        .
      </p>
      <div className="grid md:grid-cols-2 gap-2">
        {mapped.length ? (
          mapped.map(inp)
        ) : (
          <div className="text-xs text-red-700">
            Chưa chọn cột nào cho tên tuyến, lý trình… – hãy chọn cột ở các ô phía trên bảng trước.
          </div>
        )}
      </div>
      {others.length ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-blue-800">
            Tất cả các cột khác của dòng ({others.length})
          </summary>
          <div className="grid md:grid-cols-2 gap-2 mt-2">{others.map(inp)}</div>
        </details>
      ) : (
        ""
      )}{" "}
      <div className="mt-3 flex gap-2">
        <button className="btn green" onClick={() => saveRouteRow()}>
          Lưu và cập nhật
        </button>
        <button className="btn gray" onClick={() => closeRouteRow()}>
          Hủy
        </button>
      </div>
    </>
  );
}
