import { routeFixFormView } from "../../runtime/core/feedback.js";
import { isJunkRoute } from "../../runtime/routes/lookup.js";
import { S } from "../../runtime/core/state.js";
import { MG_B, normMg } from "../../runtime/core/constants.js";
import { IS_ADMIN } from "../../runtime/core/access.js";
import {
  applyRouteFix,
  applySureSuggestions,
  closeRouteFix,
  openRouteFix,
  bannerView,
} from "../../runtime/routes/fixes.js";

export function RouteFixBanner() {
  const data = bannerView.useValue();
  if (!data) return null;
  const { is, nInc, empty } = data;
  return (
    <div
      id="routeFixBanner"
      className="card mt-3 flex flex-wrap items-center justify-between gap-2"
      style={{ borderLeft: "6px solid #c2410c", background: "#fff7ed" }}
    >
      <div className="text-sm">
        {empty.length ? (
          <div>
            <b>⚠ Văn phòng {empty.join(", ")} chưa có số liệu tuyến trong Danh mục tuyến</b> – tên
            tuyến ở các bảng bên dưới đang lấy theo dữ liệu vụ, chưa theo số liệu tuyến. Hãy nạp
            file số liệu tuyến của Văn phòng trong tab “Tuyến đường (Excel)”.
          </div>
        ) : (
          ""
        )}
        {is.length ? (
          <div>
            <b>
              ⚠ {is.length} tên tuyến ({nInc} vụ) chưa khớp Danh mục tuyến
            </b>{" "}
            nên chưa phân loại được Quản lý trực tiếp / BOT:{" "}
            {is
              .slice(0, 6)
              .map((x) => x.route + " (" + x.n + ")")
              .join(", ")}
            {is.length > 6 ? "…" : ""}
          </div>
        ) : (
          ""
        )}
      </div>
      {IS_ADMIN && (
        <button className="btn orange" onClick={() => openRouteFix()}>
          Đối chiếu tên tuyến
        </button>
      )}
    </div>
  );
}
const rfLabel = (r) =>
  `${String(r.label ?? "").trim() || r.route}${r.office ? " [" + r.office + "]" : ""}${r.kmFrom != null ? ` (Km ${r.kmFrom}–${r.kmTo})` : ""}${normMg(r.mgmt) === MG_B ? " – BOT/DNDA" : ""}`;
export function RouteFixForm() {
  const data = routeFixFormView.useValue();
  if (!data) return null;
  const { is, all, sugOf } = data;
  const rows = is.map((it, k) => {
    const sg = sugOf(it).slice(0, 5),
      ids = new Set(sg.map((x) => x.i));
    return (
      <tr key={k}>
        <td>{it.office || "—"}</td>
        <td className="font-semibold">
          {it.route}
          {isJunkRoute(it.route) ? (
            <>
              {" "}
              <span className="badge" style={{ background: "#dc2626" }}>
                không phải tên tuyến
              </span>
            </>
          ) : (
            ""
          )}
        </td>
        <td className="text-center">{it.n}</td>
        <td className="text-center text-xs">{it.kmMax >= 0 ? `${it.kmMin}–${it.kmMax}` : ""}</td>
        <td className="text-xs">
          {it.type === "km"
            ? "Tuyến có trong danh mục nhưng lý trình nằm ngoài các đoạn đã khai báo"
            : "Tên tuyến chưa có trong danh mục"}
        </td>
        <td>
          <select
            key={it.office + "|" + it.route + "|" + it.kmMin}
            defaultValue={sg[0]?.i ?? ""}
            id={`rf_${k}`}
            className="inp"
            style={{ minWidth: "260px", width: "max-content" }}
          >
            <option value="">— chọn tuyến trong danh mục —</option>
            {sg.length ? (
              <optgroup label="Đề xuất">
                {sg.map((x, j) => (
                  <option key={j} value={x.i}>
                    {rfLabel(x.r)}
                  </option>
                ))}
              </optgroup>
            ) : (
              ""
            )}
            <optgroup label="Tất cả các tuyến trong Danh mục tuyến">
              {all
                .filter((x) => !ids.has(x.i))
                .map((x, index) => (
                  <option key={index} value={x.i}>
                    {rfLabel(x.r)}
                  </option>
                ))}
            </optgroup>
          </select>
        </td>
        <td>
          <button className="btn orange" onClick={() => applyRouteFix(k)}>
            Gán
          </button>
        </td>
      </tr>
    );
  });
  return (
    <>
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3 className="font-bold">Đối chiếu tên tuyến với Danh mục tuyến (số liệu tuyến)</h3>
        <button className="btn gray" onClick={() => closeRouteFix()}>
          Đóng
        </button>
      </div>
      <p className="text-xs text-slate-600 mb-2">
        Liệt kê các tên tuyến trong dữ liệu vụ TNGT chưa khớp tên / lý trình trong số liệu tuyến.
        Chọn tuyến đúng rồi bấm <b>Gán</b>: các vụ được đổi sang đúng tên tuyến, Văn phòng, hình
        thức quản lý (trực tiếp / BOT) và dự án của tuyến đó; phần mềm nhớ để các lần nhập sau tự
        gán.
      </p>
      {S.routeReg.length ? (
        ""
      ) : (
        <div className="text-sm text-red-700 mb-2">
          Danh mục tuyến đang trống – hãy nạp số liệu tuyến trước (tab “Tuyến đường (Excel)”).
        </div>
      )}{" "}
      {is.length ? (
        <>
          <div className="mb-2">
            <button className="btn green" onClick={() => applySureSuggestions()}>
              Áp dụng các đề xuất chắc chắn
            </button>
            <span className="text-xs text-slate-500">
              (chỉ các tên có một đề xuất nổi bật rõ ràng)
            </span>
          </div>
          <div className="scroll" style={{ maxHeight: "60vh" }}>
            <table className="t">
              <tbody>
                <tr>
                  <th>Văn phòng</th>
                  <th>Tên tuyến trong dữ liệu vụ</th>
                  <th>Số vụ</th>
                  <th>Lý trình</th>
                  <th>Vấn đề</th>
                  <th>Gán về tuyến</th>
                  <th></th>
                </tr>
                {rows}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="text-green-700 font-semibold p-3">
          Tất cả các vụ đã khớp Danh mục tuyến.
        </div>
      )}
    </>
  );
}
