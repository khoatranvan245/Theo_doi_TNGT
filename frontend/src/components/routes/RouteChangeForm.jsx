import { S } from "../../runtime/core/state.js";
import {
  routeChangeView,
  applyRoadDelete,
  applyRoadRename,
  applyRouteDelete,
  applyRouteRename,
  closeRd,
  UNK_ROUTE,
} from "../../runtime/routes/summaryActions.js";

export function RouteChangeForm() {
  const data = routeChangeView.useValue();
  if (!data) return null;
  const { t, m, mode, others, hasRoute } = data;
  if (mode === "pedit")
    return (
      <>
        <div className="flex justify-between items-start gap-2 mb-2">
          <h3 className="font-bold">Sửa tên tuyến chung – Văn phòng {t.office || "—"}</h3>
          <button className="btn gray" onClick={() => closeRd()}>
            Đóng
          </button>
        </div>
        <p className="text-xs text-slate-600 mb-2">
          Đổi tên xong, <b>số liệu các vụ TNGT được giữ nguyên</b> (chỉ đổi tên tuyến); dòng số liệu
          tuyến, Danh mục tuyến, các vụ TNGT, bộ lọc, Tổng quan và báo cáo tự cập nhật theo.
        </p>
        <div className="grid md:grid-cols-2 gap-2 mb-2">
          <div>
            <span className="lbl">Tên tuyến hiện tại</span>
            <input className="inp" defaultValue={t.road} disabled />
          </div>
          <div>
            <span className="lbl">Tên tuyến mới</span>
            <input id="rdNew" className="inp" defaultValue={t.road} />
          </div>
        </div>
        <p className="text-xs mb-2">
          Ảnh hưởng: <b>{m.rows.length}</b> dòng số liệu tuyến · <b>{m.regs.length}</b> đoạn trong
          Danh mục tuyến · <b>{m.incs.length}</b> vụ TNGT.
        </p>
        <p className="text-xs text-slate-500 mb-2">
          Mẹo: nhập tên của một tuyến đã có để gộp số liệu hai dòng thành một.
        </p>
        <div className="flex gap-2">
          <button className="btn green" onClick={() => applyRoadRename()}>
            Lưu và cập nhật
          </button>
          <button className="btn gray" onClick={() => closeRd()}>
            Hủy
          </button>
        </div>
      </>
    );
  if (mode === "pdel")
    return (
      <>
        <div className="flex justify-between items-start gap-2 mb-2">
          <h3 className="font-bold text-red-700">Xóa tuyến chung – Văn phòng {t.office || "—"}</h3>
          <button className="btn gray" onClick={() => closeRd()}>
            Đóng
          </button>
        </div>
        <p className="text-sm mb-2">
          Tuyến: <b>{t.road}</b>
        </p>
        <p className="text-xs mb-2">
          Dữ liệu thuộc tuyến này: <b>{m.rows.length}</b> dòng số liệu tuyến ·{" "}
          <b>{m.regs.length}</b> đoạn trong Danh mục tuyến · <b>{m.incs.length}</b> vụ TNGT.
        </p>
        <p className="text-sm mb-2">
          <b>Số liệu các vụ TNGT được giữ nguyên, không xóa vụ nào</b> (kể cả phân loại quản lý trực
          tiếp / BOT và dự án). Tên tuyến sai được xóa khỏi số liệu tuyến và Danh mục tuyến.
        </p>
        {m.incs.length ? (
          <div className="mb-2">
            <span className="lbl">Chuyển các vụ TNGT của tuyến này sang</span>
            <select id="pdTarget" className="inp">
              <option value="">“{UNK_ROUTE}” (đối chiếu lại sau)</option>
              {others.map((x, index) => (
                <option key={index} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </div>
        ) : (
          ""
        )}{" "}
        <p className="text-xs text-amber-800 mb-2">
          Nên bấm “Sao lưu (JSON)” ở Cài đặt trước khi xóa.
        </p>
        <div className="flex gap-2">
          <button className="btn red" onClick={() => applyRoadDelete()}>
            Xóa tên tuyến
          </button>
          <button className="btn gray" onClick={() => closeRd()}>
            Hủy
          </button>
        </div>
      </>
    );
  if (mode === "edit")
    return (
      <>
        <div className="flex justify-between items-start gap-2 mb-2">
          <h3 className="font-bold">Sửa tên tuyến – Văn phòng {t.office}</h3>
          <button className="btn gray" onClick={() => closeRd()}>
            Đóng
          </button>
        </div>
        <p className="text-xs text-slate-600 mb-2">
          Đổi tên xong, các nơi sau tự cập nhật: dòng số liệu tuyến (file Excel đã nạp), Danh mục
          tuyến, các vụ TNGT mang tên tuyến này, bộ lọc, Tổng quan và báo cáo.
        </p>
        <div className="grid md:grid-cols-2 gap-2 mb-2">
          <div>
            <span className="lbl">Tên tuyến hiện tại</span>
            <input className="inp" defaultValue={t.route} disabled />
          </div>
          <div>
            <span className="lbl">Tên tuyến mới</span>
            <input id="rdNew" className="inp" defaultValue={t.route} />
          </div>
        </div>
        <p className="text-xs mb-2">
          Ảnh hưởng: <b>{m.rows.length}</b> dòng số liệu tuyến · <b>{m.regs.length}</b> đoạn trong
          Danh mục tuyến · <b>{m.incs.length}</b> vụ TNGT hiển thị ở dòng này (các vụ ghi tên tuyến
          chính như “QL.1” vẫn tự khớp theo lý trình).
        </p>
        <p className="text-xs text-slate-500 mb-2">
          Mẹo: nhập tên của một tuyến đã có để gộp hai dòng thành một.
        </p>
        <div className="flex gap-2">
          <button className="btn green" onClick={() => applyRouteRename()}>
            Lưu và cập nhật
          </button>
          <button className="btn gray" onClick={() => closeRd()}>
            Hủy
          </button>
        </div>
      </>
    );
  if (mode === "del")
    return (
      <>
        <div className="flex justify-between items-start gap-2 mb-2">
          <h3 className="font-bold text-red-700">Xóa tuyến – Văn phòng {t.office}</h3>
          <button className="btn gray" onClick={() => closeRd()}>
            Đóng
          </button>
        </div>
        <p className="text-sm mb-2">
          Tuyến: <b>{t.route}</b>
        </p>
        <p className="text-xs mb-2">
          Dữ liệu thuộc tuyến này: <b>{m.rows.length}</b> dòng số liệu tuyến ·{" "}
          <b>{m.regs.length}</b> đoạn trong Danh mục tuyến · <b>{m.incs.length}</b> vụ TNGT.
        </p>
        <div className="space-y-2 text-sm">
          {hasRoute ? (
            <label className="flex gap-2 items-start">
              <input type="radio" name="rdMode" value="keep" defaultChecked />
              <span>
                Xóa khỏi số liệu tuyến và Danh mục tuyến, <b>giữ lại</b> các vụ TNGT (các vụ đó sẽ ở
                “Chưa phân loại” nếu không còn khớp tuyến nào).
              </span>
            </label>
          ) : (
            ""
          )}{" "}
          {m.incs.length ? (
            <label className="flex gap-2 items-start">
              <input type="radio" name="rdMode" value="all" defaultChecked={!hasRoute} />
              <span>
                Xóa <b>cả {m.incs.length} vụ TNGT</b> thuộc tuyến này
                {hasRoute ? " và số liệu tuyến" : ""} (không hoàn tác được).
              </span>
            </label>
          ) : (
            ""
          )}
        </div>
        {!hasRoute && m.incs.length ? (
          <p className="text-xs text-slate-500 mt-2">
            Tuyến này chỉ có trong dữ liệu vụ TNGT, chưa có trong số liệu tuyến. Nếu chỉ ghi sai
            tên, hãy dùng nút “Sửa” để đổi sang đúng tên tuyến thay vì xóa.
          </p>
        ) : (
          ""
        )}{" "}
        {!hasRoute && !m.incs.length ? (
          <p className="text-xs text-slate-500 mt-2">Không còn dữ liệu nào thuộc dòng này.</p>
        ) : (
          ""
        )}{" "}
        <p className="text-xs text-amber-800 mt-2">
          Nên bấm “Sao lưu (JSON)” ở Cài đặt trước khi xóa số lượng lớn.
        </p>
        <div className="mt-3 flex gap-2">
          {hasRoute || m.incs.length ? (
            <button className="btn red" onClick={() => applyRouteDelete()}>
              Xóa
            </button>
          ) : (
            ""
          )}
          <button className="btn gray" onClick={() => closeRd()}>
            Hủy
          </button>
        </div>
      </>
    );
  return null;
}
