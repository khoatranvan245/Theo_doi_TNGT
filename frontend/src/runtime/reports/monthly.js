import { createView } from "../core/view.js";
import { parseMonthlySheet } from "../excel/monthlyParser.js";
import { LS, S } from "../core/state.js";
import { mergeIncidents } from "../excel/mergeIncidents.js";
import { applyCompanies, mergeCompanies } from "../routes/companies.js";
import { MG_B, normMg } from "../core/constants.js";
import { kmVal } from "../core/format.js";
import { regLookup } from "../routes/lookup.js";
import { saveInc } from "../core/persistence.js";
import { renderAll } from "../navigation.js";

export const monthlyRowsView = createView();
export const monthlyImportLogView = createView();

let lastImportLog = [];

function setImportLog(log) {
  lastImportLog = log;
}
/** Nhập các sheet báo cáo tháng vào hệ thống: GỘP (thêm vụ mới, giữ bản cũ nếu trùng, bổ sung ô trống) */
function importMonthlySheets(sheets, fileName, defOffice, silent, assignments) {
  const log = [];
  let added = 0;
  sheets.forEach((sh) => {
    const res = parseMonthlySheet(sh.aoa, sh.name, defOffice, { assignments }, sh.r0);
    if (!res) {
      log.push({ sheet: sh.name, skip: true });
      return;
    }
    if (!res.office) {
      log.push({
        sheet: sh.name,
        error: "Không xác định được Văn phòng – hãy chọn Văn phòng ở ô bên cạnh.",
      });
      return;
    }
    const key = `bc|${res.office}|${res.start}`;
    S.incidents = S.incidents.filter((i) => !i.demo);
    const mr = mergeIncidents(res.incidents);
    added += mr.added.length;
    res.merge = mr;
    mergeCompanies(res.office, res.companies);
    res.incidents.forEach((i) => {
      if (i.mgmt !== MG_B || !i.project) return;
      const e = regLookup(i.route, i.office, kmVal(i));
      if (
        e &&
        normMg(e.mgmt) === MG_B &&
        !e.company &&
        e.kmFrom != null &&
        kmVal(i) >= Math.min(e.kmFrom, e.kmTo) &&
        kmVal(i) <= Math.max(e.kmFrom, e.kmTo)
      ) {
        e.project = i.project;
        e.company = i.company;
      }
    });
    const rep = {
      key,
      office: res.office,
      start: res.start,
      end: res.end,
      label: res.label,
      file: fileName,
      sheet: sh.name,
      importedAt: new Date().toISOString(),
      nD: res.tot.D,
      nB: res.tot.B,
      deaths: res.tot.deaths,
      injured: res.tot.injured,
      ok: res.checks.every((c) => c.ok),
      merge: {
        add: mr.added.length,
        dup: mr.dup,
        fill: mr.filled,
        conf: mr.conflicts.length,
      },
    };
    const ix = S.reports.findIndex((x) => x.key === key);
    if (ix >= 0) S.reports[ix] = rep;
    else S.reports.push(rep);
    log.push({ sheet: sh.name, res, rep });
  });
  applyCompanies();
  saveInc();
  LS.set("tngt_reports", S.reports);
  setImportLog(log);
  if (!silent) {
    renderAll();
  }
  return { log, added };
}

function deleteReport(key) {
  if (!confirm("Xóa toàn bộ vụ TNGT của kỳ báo cáo này?")) return;
  S.incidents = S.incidents.filter((i) => i.src !== key);
  S.reports = S.reports.filter((r) => r.key !== key);
  saveInc();
  LS.set("tngt_reports", S.reports);
  renderAll();
}

function renderMonthly() {
  const rep = S.reports
    .slice()
    .sort((a, b) => a.start.localeCompare(b.start) || a.office.localeCompare(b.office));
  monthlyRowsView.publish({ rep });
  const lg = lastImportLog;
  monthlyImportLogView.publish({ lg });
}

export { deleteReport, importMonthlySheets, lastImportLog, renderMonthly, setImportLog };
