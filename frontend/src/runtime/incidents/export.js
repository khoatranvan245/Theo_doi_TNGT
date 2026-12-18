import { ensureLibrary } from "../core/libraries.js";
import { incClass, incidentListRows, spotMap } from "./list.js";
import { autoNarrative, fmtKm, fmtKmV, toast } from "../core/format.js";
import { FIELDS, GRP_SHORT } from "../core/constants.js";
import { groupOf, mgText } from "../routes/lookup.js";
import { incKind } from "./kind.js";
import { H_STATUS, findHandling } from "./blackspots.js";

/* ============ EXCEL VỤ TNGT ============ */
function incRows(list) {
  const SM = spotMap();
  return list.map((i, x) => {
    const o = { STT: x + 1 };
    FIELDS.forEach(
      ([k, l]) =>
        (o[l] =
          k === "datetime"
            ? i.datetime.replace("T", " ")
            : k === "narrative"
              ? i.narrative || autoNarrative(i)
              : k === "infraCause"
                ? i.infraCause === "yes"
                  ? "Có"
                  : i.infraCause === "no"
                    ? "Không"
                    : ""
                : i[k]),
    );
    o["Lý trình"] = fmtKm(i.km, i.m);
    o["Nhóm quản lý"] = GRP_SHORT[groupOf(i)];
    o["Đơn vị quản lý tuyến"] = mgText(i);
    const c = incClass(i, SM),
      s = c.spot;
    o["Loại vụ (Điều 14)"] = incKind(i);
    o["Phân loại vị trí (Điều 14)"] = c.label;
    o["Điều kiện đạt (Điều 14)"] = s ? s.rules.join("; ") : "";
    o["Đoạn tuyến được phân loại"] = s
      ? `${fmtKmV(s.kmFrom)} – ${fmtKmV(Math.max(s.kmTo, s.kmFrom))}`
      : "";
    o["Trạng thái xử lý (Điều 15)"] = s
      ? (findHandling(s) || {}).status || H_STATUS[0]
      : "";
    return o;
  });
}

async function exportIncidentsXlsx() {
  if (!(await ensureLibrary("excel"))) return;
  const list = incidentListRows().map(({ i }) => i);
  if (!list.length) {
    toast("Không có dữ liệu để xuất");
    return;
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(incRows(list)),
    "Danh sách vụ TNGT",
  );
  XLSX.writeFile(wb, "danh_sach_TNGT.xlsx");
}

export { exportIncidentsXlsx, incRows };
