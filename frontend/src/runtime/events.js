import { notifyUser } from "./core/feedback.js";
import { $ } from "./core/format.js";
import { readWorkbookFile, visibleSheetRows } from "./excel/workbook.js";
import { autoHeaderRow, autoMap } from "./excel/routeMapping.js";
import { classifySheet } from "./excel/incidentParser.js";
import { importIncidentsFile } from "./excel/importIncidents.js";
import { importRouteSheets } from "./excel/importRoutes.js";
import { withExcelImport } from "./excel/importSession.js";

async function onRouteFile(e) {
  const f = e.target.files[0];
  if (!f) return;
  notifyUser("routeMsg", "Đang đọc file...");
  try {
    await withExcelImport(
      async () => {
        const wb = await readWorkbookFile(f);
        const sheets = wb.SheetNames.filter((_, index) => !wb.Workbook?.Sheets?.[index]?.Hidden)
          .map((nm) => ({
            name: nm,
            aoa: visibleSheetRows(wb.Sheets[nm]),
          }))
          .filter((s) => s.aoa.some((r) => r.some((c) => String(c ?? "").trim() !== "")));
        if (!sheets.length) throw new Error("File không có dữ liệu");
        const routeLike = (a) => {
          const m = autoMap((a[autoHeaderRow(a)] || []).map(String));
          return m.name !== "" && (m.kmStart !== "" || m.desc !== "");
        };
        if (
          !sheets.some((s) => classifySheet(s.aoa, s.name, "") === "routes" || routeLike(s.aoa))
        ) {
          notifyUser(
            "routeMsg",
            "File không phải số liệu tuyến đường – đang tự nhận dạng và nhập vào mục Nhập vụ TNGT…",
            "text-slate-500",
          );
          return importIncidentsFile(f, {
            msg: "routeMsg",
            log: null,
          });
        }
        return importRouteSheets(f.name, sheets, $("impOffice").value);
      },
      false,
      [f.name],
    );
  } catch (err) {
    notifyUser("routeMsg", "Lỗi khi nhập file: " + err.message + "", "text-red-700");
  }
  e.target.value = "";
}

export { onRouteFile };
