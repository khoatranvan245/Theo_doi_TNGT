import { notifyUser } from "../core/feedback.js";
import { $ } from "../core/format.js";
import { readWorkbookFile, visibleSheetRows } from "./workbook.js";
import { chooseImportRoutes, classifySheet, createRouteReview, reviewMonthlyRoutes } from "./incidentParser.js";
import { importIncidentsFile } from "./importIncidents.js";
import { importMonthlySheets, setImportLog } from "../reports/monthly.js";
import { renderAll } from "../navigation.js";

async function onMonthlyFile(e) {
  const files = [...e.target.files];
  if (!files.length) return false;
  notifyUser("monthlyMsg", "Đang đọc file…");
  let total = 0,
    cancelled = 0,
    fallbackShown = false,
    success = true;
  const all = [];
  try {
    for (const f of files) {
      const wb = await readWorkbookFile(f);
      const sheets = wb.SheetNames.filter((_, i) => !wb.Workbook?.Sheets?.[i]?.Hidden).map((nm) => ({
        name: nm,
        aoa: visibleSheetRows(wb.Sheets[nm]),
        r0: wb.Sheets[nm]["!ref"] ? XLSX.utils.decode_range(wb.Sheets[nm]["!ref"]).s.r : 0,
      }));
      const dof = $("mOffice").value || "",
        kinds = sheets
          .filter((s) => s.aoa.some((r) => r.some((c) => String(c ?? "").trim() !== "")))
          .map((s) => classifySheet(s.aoa, s.name, dof));
      if (kinds.some((k) => k !== "monthly")) {
        notifyUser(
          "monthlyMsg",
          "File không hoàn toàn đúng mẫu báo cáo tháng Văn phòng – đang tự nhận dạng từng sheet và nhập…",
          "text-slate-500",
        );
        const u = await importIncidentsFile(f, {
          msg: "monthlyMsg",
          log: null,
          office: dof,
        });
        if (u) total += u.mr.added.length;
        else cancelled++;
        fallbackShown = true;
        continue;
      }
      const review = createRouteReview();
      reviewMonthlyRoutes(sheets, dof, review);
      const assignments = review.rows.length
        ? await chooseImportRoutes(review.rows, review.names)
        : new Map();
      if (!assignments) {
        cancelled++;
        notifyUser("monthlyMsg", "Đã hủy nhập tệp " + f.name);
        fallbackShown = true;
        continue;
      }
      const r = importMonthlySheets(sheets, f.name, dof, false, assignments);
      total += r.added;
      all.push(...r.log);
      if (r.log.length && r.log.every((l) => l.skip || l.error)) {
        notifyUser(
          "monthlyMsg",
          "File không đúng mẫu báo cáo tháng – đang tự nhận dạng và nhập…",
          "text-slate-500",
        );
        const u = await importIncidentsFile(f, {
          msg: "monthlyMsg",
          log: null,
        });
        if (u) {
          total += u.mr.added.length;
        } else total += 0;
        fallbackShown = true;
      }
    }
    setImportLog(all);
    renderAll();
    if (!fallbackShown)
      notifyUser(
        "monthlyMsg",
        `Đã gộp ${files.length} file: thêm mới ${total} vụ TNGT; vụ đã có được giữ nguyên bản cũ (xem nhật ký bên dưới). Dashboard, bản đồ và báo cáo đã tự cập nhật.`,
        "text-green-700",
      );
  } catch (err) {
    success = false;
    notifyUser("monthlyMsg", "Lỗi: " + err.message + "", "text-red-700");
  }
  e.target.value = "";
  return success && cancelled < files.length;
}

export { onMonthlyFile };
