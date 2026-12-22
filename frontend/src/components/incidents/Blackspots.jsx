import { BD_LABEL, GRP_SHORT } from "../../runtime/core/constants.js";
import { S } from "../../runtime/core/state.js";
import { fmtDT, fmtKm, fmtKmV } from "../../runtime/core/format.js";
import { suggestions } from "../../runtime/analytics/alerts.js";
import { mgBadgeCls } from "../../runtime/analytics/groups.js";
import { AlertBadge, Management } from "../IncidentBadges.jsx";
import { IS_ADMIN } from "../../runtime/core/access.js";
import { showInc } from "../../runtime/incidents/details.js";
import {
  spotCriteriaView,
  spotSummaryView,
  spotRowsView,
  excludedIncidentsView,
  findHandling,
  openHandle,
  exportDossier,
  setInfra,
} from "../../runtime/incidents/blackspots.js";
import { InfrastructureField, StatusBadge } from "./HandlingFields.jsx";

function Criteria({ cfg: c }) {
  return (
    <div className="grid md:grid-cols-2 gap-2 text-xs mb-3">
      <div className="rounded-lg border border-red-200 bg-red-50 p-2">
        <b style={{ color: "#b91c1c" }}>{BD_LABEL}</b> (khoản 1 Điều 14) – trong thời gian{" "}
        {c.months} tháng xảy ra một trong các trường hợp:
        <ol className="list-[lower-alpha] pl-5">
          <li>
            Xảy ra <b>{c.bdDeathCases}</b> vụ TNGT đều có người chết;
          </li>
          <li>
            Xảy ra <b>{c.bdTotal}</b> vụ TNGT trở lên, trong đó có <b>{c.bdTotalDeath}</b> vụ có
            người chết;
          </li>
          <li>
            Xảy ra <b>{c.bdInjOnly}</b> vụ TNGT trở lên, nhưng chỉ có người bị thương.
          </li>
        </ol>
      </div>
      <div className="rounded-lg border border-orange-200 bg-orange-50 p-2">
        <b style={{ color: "#c2410c" }}>Điểm tiềm ẩn TNGT</b> (khoản 2 Điều 14) – một trong các
        trường hợp:
        <ol className="list-[lower-alpha] pl-5">
          <li>
            Trong {c.months} tháng: xảy ra <b>{c.ptCollision}</b> vụ va chạm trở lên, hoặc có ít
            nhất <b>{c.ptDeath}</b> vụ TNGT có người chết,{" "}
            {c.ptInjMin > 0 ? (
              <>
                hoặc có từ <b>{c.ptInjMin}</b> đến dưới <b>{c.bdInjOnly}</b> vụ TNGT chỉ có người bị
                thương
              </>
            ) : (
              "(điều kiện chỉ có người bị thương đang tắt)"
            )}
            ;
          </li>
          <li>
            {c.ptInfra
              ? "Hiện trạng công trình đường bộ, tổ chức giao thông, môi trường xung quanh có yếu tố gây mất ATGT (ghi nhận trong dữ liệu: hệ thống ATGT khác “Đầy đủ”, mặt đường “Hư hỏng” hoặc đã xác định do hạ tầng)"
              : "(điều kiện về yếu tố hạ tầng đang tắt trong Cài đặt)"}
            .
          </li>
        </ol>
      </div>
      <div className="md:col-span-2 text-slate-500">
        <b>Khoản 3 Điều 14:</b> nếu sau khi xác định TNGT không phải nguyên nhân của kết cấu hạ tầng
        đường bộ thì không tính là điểm hay xảy ra TNGT / điểm tiềm ẩn TNGT – dùng mục “Rà soát”
        từng vụ bên dưới để loại trừ. Vụ va chạm = vụ không có người chết, không có người bị thương.
        Quét từng đoạn tuyến <b>{c.segLen === 0.5 ? "500 m" : "1.000 m"}</b> (Thông tư không quy
        định chiều dài đoạn).
      </div>
    </div>
  );
}
const spotKey = (x) => x.route + "|" + x.kmFrom.toFixed(3);

export function SpotCriteria() {
  const data = spotCriteriaView.useValue();
  if (!data) return null;
  const { cfg } = data;
  return <Criteria cfg={cfg} />;
}
export function SpotSummary() {
  const data = spotSummaryView.useValue();
  if (!data) return null;
  const { nBD, b, done } = data;
  return (
    <>
      <b>{nBD}</b>
      {BD_LABEL} · <b>{b.length - nBD}</b> điểm tiềm ẩn · đã hoàn thành khắc phục: <b>{done}</b>/
      {b.length}
      <div className="mt-1">
        {["A", "B"].map((g, index) => {
          const bd = b.filter((x) => x.grp === g && x.type === BD_LABEL).length,
            pt = b.filter((x) => x.grp === g && x.type !== BD_LABEL).length;
          return (
            <span key={index} className="mr-2">
              <span className={`badge ${mgBadgeCls(g)}`}>{GRP_SHORT[g]}</span>
              <b>{bd}</b> điểm hay xảy ra TNGT · <b>{pt}</b> tiềm ẩn
            </span>
          );
        })}
      </div>
    </>
  );
}
export function SpotRows() {
  const data = spotRowsView.useValue();
  if (!data) return null;
  const { b, segTxt } = data;
  return (
    <tbody>
      <>
        <tr>
          <th>#</th>
          <th>Phân loại</th>
          <th>Cấp độ cảnh báo</th>
          <th>Tuyến</th>
          <th>Đơn vị quản lý tuyến</th>
          <th>Đoạn tuyến (lý trình, đoạn quét {segTxt})</th>
          <th>Số vụ TNGT</th>
          <th>Vụ có người chết</th>
          <th>Vụ va chạm</th>
          <th>Chết</th>
          <th>Thương</th>
          <th>Văn phòng</th>
          <th>Điều kiện đạt (Điều 14)</th>
          <th>Rà soát từng vụ (khoản 3 Điều 14)</th>
          <th>Gợi ý xử lý</th>
          <th>Xử lý (Điều 15)</th>
        </tr>
        {b.length ? (
          b.map((x, i) => {
            const h = findHandling(x),
              k = spotKey(x);
            const det = (
              <details data-k={k}>
                <summary className="cursor-pointer text-blue-700">
                  {x.items.length} vụ – xem / xác định nguyên nhân
                </summary>
                <table className="t mt-1">
                  <tbody>
                    <tr>
                      <th>Thời gian</th>
                      <th>Lý trình</th>
                      <th>Chết</th>
                      <th>Thương</th>
                      <th>Nguyên nhân do hạ tầng?</th>
                      <th>Thao tác</th>
                    </tr>
                    {x.items
                      .slice()
                      .sort((a, b) => a.datetime.localeCompare(b.datetime))
                      .map((v) => (
                        <tr key={v.id}>
                          <td>{fmtDT(v.datetime)}</td>
                          <td>{fmtKm(v.km, v.m)}</td>
                          <td>{v.deaths}</td>
                          <td>{v.injured}</td>
                          <td>
                            <InfrastructureField incident={v} />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="whitespace-nowrap font-semibold text-blue-700 underline"
                              aria-label={`Chi tiết vụ ${fmtDT(v.datetime)} tại ${fmtKm(v.km, v.m)}`}
                              onClick={() => showInc(v.id)}
                            >
                              Chi tiết
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </details>
            );
            return (
              <tr key={k}>
                <td>{i + 1}</td>
                <td>
                  <span
                    className="badge"
                    style={{ background: x.type === BD_LABEL ? "#dc2626" : "#f97316" }}
                  >
                    {x.type}
                  </span>
                </td>
                <td>
                  <AlertBadge value={x.alert} />
                </td>
                <td>{x.route}</td>
                <td style={{ minWidth: "130px" }}>
                  <Management value={x.items[0]} />
                </td>
                <td>
                  {fmtKmV(x.kmFrom)} – {fmtKmV(Math.max(x.kmTo, x.kmFrom))}
                </td>
                <td className="text-center font-bold">{x.tn}</td>
                <td className="text-center">{x.deathCases}</td>
                <td className="text-center">{x.collisions}</td>
                <td className="text-center" style={{ color: "#b91c1c" }}>
                  {x.deaths}
                </td>
                <td className="text-center" style={{ color: "#ea580c" }}>
                  {x.injured}
                </td>
                <td>{x.office}</td>
                <td className="text-xs" style={{ minWidth: "210px" }}>
                  {x.rules.join("; ")}
                </td>
                <td style={{ minWidth: "200px" }}>{det}</td>
                <td style={{ minWidth: "200px" }}>{suggestions(x.items).slice(0, 2).join("; ")}</td>
                <td style={{ minWidth: "150px" }}>
                  <StatusBadge value={h} />
                  <div className="mt-1 flex gap-4 whitespace-nowrap">
                    {IS_ADMIN && (
                      <button
                        className="text-blue-700 underline font-semibold"
                        onClick={() => openHandle(i)}
                      >
                        Xử lý / hồ sơ
                      </button>
                    )}
                    <button className="text-slate-600 underline" onClick={() => exportDossier(i)}>
                      Xuất hồ sơ
                    </button>
                  </div>
                </td>
              </tr>
            );
          })
        ) : (
          <tr>
            <td colSpan="15" className="text-center p-4 text-slate-400">
              Chưa có điểm hay xảy ra TNGT / điểm tiềm ẩn theo tiêu chí hiện hành
            </td>
          </tr>
        )}
      </>
    </tbody>
  );
}
export function ExcludedIncidents() {
  const data = excludedIncidentsView.useValue();
  if (!data) return null;
  const { ex } = data;
  return ex.length ? (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-semibold">
        {ex.length} vụ đã được xác định không do kết cấu hạ tầng – không tính vào phân loại (khoản 3
        Điều 14)
      </summary>
      <table className="t mt-1">
        <tbody>
          <tr>
            <th>Thời gian</th>
            <th>Tuyến</th>
            <th>Lý trình</th>
            <th>Chết</th>
            <th>Thương</th>
            <th>Nguyên nhân</th>
            <th></th>
          </tr>
          {ex.map((v, index) => (
            <tr key={v.id}>
              <td>{fmtDT(v.datetime)}</td>
              <td>{v.route}</td>
              <td>{fmtKm(v.km, v.m)}</td>
              <td>{v.deaths}</td>
              <td>{v.injured}</td>
              <td>{v.cause}</td>
              <td>
                {v.infraCause === "no" ? (
                  <>
                    {IS_ADMIN && (
                      <button
                        className="text-blue-700 underline"
                        onClick={() => setInfra(v.id, "")}
                      >
                        Tính lại vào phân loại
                      </button>
                    )}
                  </>
                ) : (
                  <span className="text-xs text-slate-400">loại tự động theo Cài đặt</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  ) : (
    ""
  );
}
