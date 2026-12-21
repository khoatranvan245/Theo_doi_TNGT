import { feedback, notifyUser, importErrorView } from "../core/feedback.js";
import { $, cs, norm, pad, rk, toast, uid } from "../core/format.js";
import { S } from "../core/state.js";
import { saveRouteSettings } from "../core/shared.js";
import { saveInc } from "../core/persistence.js";
import { renderAll } from "../navigation.js";
import {
  buildRouteIndex,
  canonRoute,
  chooseImportRoutes,
  classifySheet,
  createRouteReview,
  detectIncHeader,
  isNarrativeIncidentSheet,
  normLevel,
  normOffice,
  parseNarrativeSheet,
  parseXlDate,
  parseXlTime,
  resolveImportLocation,
  reviewMonthlyRoutes,
  toInt,
} from "./incidentParser.js";
import { okLL, parseKmCell } from "./coordinates.js";
import { groupOf, isJunkRoute, renameRoute } from "../routes/lookup.js";
import { computeCoords } from "../routes/geometry.js";
import { normMg } from "../core/constants.js";
import { readWorkbookFile, visibleSheetRows } from "./workbook.js";
import { detectOffice } from "./routeMapping.js";
import { IS_EMPLOYEE } from "../core/access.js";
import { excelImportSnapshot, restoreExcelImport, withExcelImport } from "./importSession.js";
import { importMonthlySheets } from "../reports/monthly.js";
import { importRouteSheets } from "./importRoutes.js";
import { dupPolicy, incKey, mergeIncidents } from "./mergeIncidents.js";
import { applyCompanies } from "../routes/companies.js";

/** Gán tên tuyến trong file về tuyến có trong danh mục (nhớ cho các lần nhập sau) */
let __unmatched = [];

function applyRouteAliasIdx(i) {
  const raw = __unmatched[i],
    sel = $("al_" + i);
  if (!raw || !sel || !sel.value) return;
  applyRouteAlias(raw, sel.value);
}

function applyRouteAlias(raw, target) {
  S.settings.routeAlias = S.settings.routeAlias || {};
  S.settings.routeAlias[rk(raw)] = target;
  saveRouteSettings();
  let n = 0;
  S.incidents.forEach((i) => {
    if (rk(i.route) === rk(raw)) {
      i.route = target;
      n++;
    }
  });
  saveInc();
  renderAll();
  toast(`Đã gán “${raw}” → “${target}” cho ${n} vụ; các lần nhập sau sẽ tự nhận`);
}
let activeIncidentImport = null;
let incidentImportEditIndex = -1;

function parseStructuredIncidentRow(R, cols, context) {
  const g = (k) => (cols[k] === undefined ? "" : R[cols[k]]),
    rawRoute = g("route"),
    rawDt = cols.datetime !== undefined ? g("datetime") : g("date"),
    rawKm = cols.km !== undefined && String(g("km")).trim() !== "" ? g("km") : g("kmm");
  if (String(rawRoute).trim() === "" && String(rawKm).trim() === "" && String(rawDt).trim() === "")
    return { skip: true };
  let dt = parseXlDate(rawDt);
  if (!dt)
    return {
      error: `ngày giờ không đọc được: “${String(rawDt).slice(0, 40)}” (cần dạng 07/11/2026 14:30, 2026-11-07 14:30 hoặc số ngày của Excel)`,
    };
  if (!dt.hasTime && cols.time !== undefined) {
    const tt = parseXlTime(g("time"));
    if (tt) {
      dt = {
        iso: dt.iso.slice(0, 11) + pad(tt[0]) + ":" + pad(tt[1]),
        hasTime: true,
      };
    }
  }
  const noTime = !dt.hasTime,
    kmv = parseKmCell(rawKm, g("m"));
  if (!kmv.ok)
    return {
      noTime,
      error: `lý trình không đọc được: “${String(rawKm).slice(0, 30)}” (cần dạng Km1205+500, 1205+500 hoặc tách 2 cột Km và m)`,
    };
  const detected = canonRoute(rawRoute, context.idx);
  const { route, office, fields } = resolveImportLocation(
    context.reviewRoute,
    context.sheet,
    context.row,
    detected,
    rawRoute,
    dt,
    kmv,
    normOffice(g("office")),
    context.fileOffice,
    {
      narrative: g("narrative"), location: g("kmm"), cause: g("cause"),
      vehicles: g("vehicles"), deaths: g("deaths"), injured: g("injured"),
      project: g("project"), lat: g("lat"), lng: g("lng"),
    },
  );
  if (!route || isJunkRoute(route))
    return {
      error: !route
        ? "thiếu tên tuyến đường"
        : `“${String(rawRoute).slice(0, 30)}” không phải tên tuyến đường`,
    };
  const deaths = toInt(g("deaths")),
    injured = toInt(g("injured"));
  let lat = parseFloat(String(g("lat")).replace(",", ".")),
    lng = parseFloat(String(g("lng")).replace(",", "."));
  if (!isFinite(lat)) lat = 0;
  if (!isFinite(lng)) lng = 0;
  if (lat > 100 && lng < 30 && lng > 0) {
    const z = lat;
    lat = lng;
    lng = z;
  }
  if (!okLL(lat, lng)) {
    lat = 0;
    lng = 0;
  }
  let noCoord = false;
  if (!lat) {
    const p = computeCoords(route, kmv.km, kmv.m);
    if (p) {
      lat = +p[0].toFixed(6);
      lng = +p[1].toFixed(6);
    } else noCoord = true;
  }
  const rtx = norm(g("routeType")),
    rtype = /cao toc/.test(rtx) ? "Cao tốc" : rtx ? "QL" : /^ct/i.test(route) ? "Cao tốc" : "QL",
    ic = norm(g("infraCause")),
    infra = /^khong/.test(ic) ? "no" : /^co/.test(ic) ? "yes" : "";
  return {
    noTime,
    noOffice: !office,
    noCoord,
    item: {
      id: uid(),
      createdAt: new Date().toISOString(),
      datetime: dt.iso,
      route,
      routeType: rtype,
      km: kmv.km,
      m: kmv.m,
      lat,
      lng,
      level: normLevel(g("level"), deaths, injured),
      deaths,
      injured,
      vehicles: cs(g("vehicles")),
      roadCondition: cs(g("roadCondition")),
      atgt: cs(g("atgt")),
      cause: cs(g("cause")),
      office,
      mgmt: normMg(g("mgmt")),
      project: cs(g("project")),
      ...fields,
      infraCause: infra,
      narrative: cs(g("narrative")),
      _row: context.row,
      _sheet: context.sheet,
    },
  };
}

async function importIncidentsFile(f, ids) {
  ids = ids || { msg: "impIncMsg", log: "impIncLog" };
  activeIncidentImport = null;
  const msg = ids.msg;
  notifyUser(msg, "Đang đọc file…");
  const wb = await readWorkbookFile(f),
    fileOffice = (ids && ids.office) || detectOffice(f.name, []);
  const incidentSheets = [],
    sheetInfo = [],
    monthlySheets = [],
    routeSheetsIn = [];
  wb.SheetNames.forEach((nm, sheetIndex) => {
    if (wb.Workbook?.Sheets?.[sheetIndex]?.Hidden) {
      sheetInfo.push(`Sheet “${nm}”: bỏ qua vì đang ẩn`);
      return;
    }
    const ws = wb.Sheets[nm],
      aoa = visibleSheetRows(ws);
    const r0 = ws["!ref"] && XLSX.utils.decode_range ? XLSX.utils.decode_range(ws["!ref"]).s.r : 0;
    const kind = classifySheet(aoa, nm, fileOffice);
    if (kind === "monthly") {
      monthlySheets.push({ name: nm, aoa, r0 });
      return;
    }
    if (kind === "routes") {
      routeSheetsIn.push({ name: nm, aoa });
      return;
    }
    incidentSheets.push({ nm, aoa, r0 });
  });
  let monthlyAdded = 0,
    routeNote = "";
  if (IS_EMPLOYEE && (monthlySheets.length || routeSheetsIn.length)) {
    notifyUser(
      msg,
      "Nhân viên chỉ được nhập sheet vụ TNGT, không được nhập báo cáo tháng hoặc dữ liệu tuyến.",
      "text-red-700",
    );
    return null;
  }
  // A monthly batch can continue to the next file after this file is cancelled.
  const beforeMixedFile =
    ids.msg === "monthlyMsg" &&
    (incidentSheets.length || monthlySheets.length) && routeSheetsIn.length
      ? excelImportSnapshot()
      : null;
  if (routeSheetsIn.length) {
    const rr = await importRouteSheets(f.name, routeSheetsIn, "auto", msg);
    routeNote = rr
      ? `Sheet số liệu tuyến: đã nạp ${rr.rpt.length} sheet vào Văn phòng ${rr.office}, thêm ${rr.rg.n} đoạn vào Danh mục tuyến`
      : "Sheet số liệu tuyến: chưa tự nhận được Văn phòng – hãy dùng mục “Tuyến đường (Excel)” và chọn Văn phòng";
    sheetInfo.push(routeNote);
  }
  const idx = buildRouteIndex();
  function parseIncidentSheets(reviewRoute) {
    const batch = [],
      errs = [],
      notes = [];
    let total = 0,
      noCoord = 0,
      noOffice = 0,
      noTime = 0;
    incidentSheets.forEach(({ nm, aoa, r0 }) => {
      const hd = detectIncHeader(aoa);
      if (!hd) {
        if (!isNarrativeIncidentSheet(aoa, nm)) {
          notes.push(`Sheet “${nm}”: bỏ qua vì không nhận diện được nội dung vụ TNGT`);
          return;
        }
        const nr = parseNarrativeSheet(aoa, nm, { idx, r0, fileOffice, reviewRoute });
        nr.items.forEach((o) => {
          batch.push(o);
          total++;
        });
        nr.errs.forEach((e) => {
          errs.push(e);
          total++;
        });
        noTime += nr.noTime;
        noOffice += nr.noOffice;
        notes.push(
          nr.items.length || nr.errs.length
            ? `Sheet “${nm}”: báo cáo dạng tự do (ngày giờ, lý trình lấy trong nội dung)${nr.office ? ", Văn phòng " + nr.office : ""} – đọc được ${nr.items.length} vụ`
            : `Sheet “${nm}”: không có vụ TNGT (không thấy dòng nào có ngày giờ và lý trình Km…)`,
        );
        return;
      }
      const cols = hd.cols;
      let ok = 0;
      for (let r = hd.row + 1; r < aoa.length; r++) {
        const R = aoa[r] || [];
        if (R.every((c) => String(c ?? "").trim() === "")) continue;
        const xr = r0 + r + 1,
          parsed = parseStructuredIncidentRow(R, cols, {
            idx,
            reviewRoute,
            fileOffice,
            row: xr,
            sheet: nm,
          });
        if (parsed.skip) continue;
        total++;
        if (parsed.noTime) noTime++;
        if (parsed.error) {
          errs.push({
            sheet: nm,
            row: xr,
            msg: parsed.error,
            kind: "tabular",
            rawRow: R.slice(),
            headers: (aoa[hd.row] || []).slice(),
            cols,
            sourceIndex: r,
            fileOffice,
            routeIndex: idx,
          });
          continue;
        }
        if (parsed.noOffice) noOffice++;
        if (parsed.noCoord) noCoord++;
        batch.push(parsed.item);
        ok++;
      }
      notes.push(`Sheet “${nm}”: dòng tiêu đề ở dòng ${r0 + hd.row + 1}, đọc được ${ok} vụ`);
    });
    return { batch, errs, notes, total, noCoord, noOffice, noTime };
  }

  const review = createRouteReview();
  reviewMonthlyRoutes(monthlySheets, fileOffice, review);
  let assignments;
  let parsed = parseIncidentSheets(review);
  if (review.rows.length) {
    assignments = await chooseImportRoutes(review.rows, review.names);
    if (!assignments) {
      if (beforeMixedFile) restoreExcelImport(beforeMixedFile);
      notifyUser(msg, "Đã hủy nhập tệp.");
      return null;
    }
    if (assignments.size) {
      // Recompute office and coordinates before checking for duplicates.
      parsed = parseIncidentSheets({ assignments });
    }
  }
  if (monthlySheets.length) {
    const rm = importMonthlySheets(monthlySheets, f.name, fileOffice || "", true, assignments);
    monthlyAdded = rm.added;
    rm.log.forEach((l) =>
      sheetInfo.push(
        l.error
          ? `Sheet “${l.sheet}”: ${l.error}`
          : `Sheet “${l.sheet}”: báo cáo tháng mẫu Văn phòng ${l.res.office} (${l.res.label || ""}) – thêm mới ${l.res.merge.added.length} vụ, trùng ${l.res.merge.dup} vụ`,
      ),
    );
  }
  const { batch, errs, notes, total, noCoord, noOffice, noTime } = parsed;
  sheetInfo.push(...notes);
  if (!batch.length && !total && !monthlySheets.length && !routeSheetsIn.length) {
    notifyUser(
      msg,
      `Không đọc được vụ nào. ${sheetInfo.join("; ") || "File không có dữ liệu."} Hãy dùng đúng file mẫu (nút “Tải file mẫu”) hoặc kiểm tra tên cột Tuyến đường, Km, Ngày giờ.`,
      "text-red-700",
    );
    return null;
  }
  const seen = new Map(),
    uniq = [],
    inFile = [];
  batch.forEach((o) => {
    const k = incKey(o),
      p = seen.get(k);
    if (!p) {
      seen.set(k, o);
      uniq.push(o);
    } else
      inFile.push({
        sheet: o._sheet,
        row: o._row,
        first: p._row,
        same: p.deaths === o.deaths && p.injured === o.injured,
        d: `chết ${o.deaths}, thương ${o.injured}`,
        d0: `chết ${p.deaths}, thương ${p.injured}`,
      });
  });
  uniq.forEach((o) => {
    delete o._row;
    delete o._sheet;
  });
  const mr = mergeIncidents(uniq);
  saveInc();
  applyCompanies();
  renderAll();
  const upd = !IS_EMPLOYEE && dupPolicy() === "update" ? mr.conflicts.length : 0,
    kept = mr.dup - upd,
    anyAdded = mr.added.length + monthlyAdded,
    G = { A: 0, B: 0, U: 0 };
  mr.added.forEach((i) => G[groupOf(i)]++);

  const knownRt = new Set(
      S.routeReg.flatMap((r) => [rk(renameRoute(r.road || "")), rk(renameRoute(r.route))]),
    ),
    um = {};
  let outRange = 0;
  mr.added.forEach((i) => {
    const key = rk(renameRoute(i.route));
    if (knownRt.has(key) && groupOf(i) === "U") outRange++;
    else if (!review.known.has(key) && !(S.settings.routeAlias || {})[rk(i.route)]) {
      um[i.route] = (um[i.route] || 0) + 1;
    }
  });
  __unmatched = Object.keys(um);
  const known = review.names;
  const warn = [
    outRange
      ? `${outRange} vụ có tuyến đã có trong danh mục nhưng lý trình nằm ngoài các đoạn đã khai báo nên chưa phân loại được Quản lý trực tiếp / BOT (file cũ có thể dùng lý trình khác hệ hiện hành – kiểm tra số liệu tuyến)`
      : "",
    noCoord ? `${noCoord} vụ chưa tính được tọa độ (tuyến chưa có tọa độ trong số liệu tuyến)` : "",
    noOffice ? `${noOffice} vụ chưa xác định được Văn phòng QLĐB` : "",
    noTime ? `${noTime} vụ không có giờ (mặc định 00:00)` : "",
  ].filter(Boolean);
  activeIncidentImport = {
    errors: errs,
    repaired: 0,
    refresh() {
      feedback[msg].publish({
        incidents: {
          total,
          mr: { addedCount: mr.added.length, filled: mr.filled, conflicts: mr.conflicts },
          hasMonthly: monthlySheets.length > 0,
          monthlyAdded,
          G,
          upd,
          kept,
          inFile,
          errs: errs.slice(),
          sheetInfo,
          unmatched: __unmatched,
          known,
          um,
          warn,
          repaired: this.repaired,
        },
      });
    },
  };
  activeIncidentImport.refresh();
  toast(
    `Đã gộp ${total} dòng: thêm mới ${anyAdded}, cập nhật ${upd}, trùng ${kept}${errs.length ? `, lỗi ${errs.length}` : ""}`,
  );
  return { mr, errs, total };
}

function editImportError(index) {
  const error = activeIncidentImport?.errors[index];
  if (!error) return;
  incidentImportEditIndex = index;
  importErrorView.publish(error);
}

function closeImportError() {
  importErrorView.publish(null);

  incidentImportEditIndex = -1;
}

async function saveImportError() {
  const state = activeIncidentImport,
    error = state?.errors[incidentImportEditIndex];
  if (!error) return;
  const rawRow = error.rawRow || [],
    headers = error.headers || [],
    count = Math.max(rawRow.length, headers.length),
    row = Array.from({ length: count }, (_, c) =>
      $(`ir_${c}`) ? $(`ir_${c}`).value : String(rawRow[c] ?? ""),
    );
  error.rawRow = row;
  let item = null,
    validation = "";
  function parseEditedRow(reviewRoute) {
    if (error.kind === "tabular") {
      const parsed = parseStructuredIncidentRow(row, error.cols, {
        reviewRoute,
        idx: error.routeIndex,
        fileOffice: error.fileOffice,
        row: error.row,
        sheet: error.sheet,
      });
      item = parsed.item || null;
      validation = parsed.error || (parsed.skip ? "Dòng hiện không có dữ liệu vụ TNGT." : "");
    } else if (error.kind === "narrative") {
      error.sourceAoA[error.sourceIndex] = row;
      const parsed = parseNarrativeSheet(error.sourceAoA, error.sheet, {
        ...error.narrativeContext, reviewRoute,
      });
      item = parsed.items.find((candidate) => candidate._row === error.row);
      validation = item
        ? ""
        : parsed.errs.find((candidate) => candidate.row === error.row)?.msg ||
          "Dòng này chưa được nhận diện là một vụ TNGT hợp lệ.";
    }
  }
  const review = createRouteReview();
  parseEditedRow(review);
  const rows = review.rows.filter((entry) => entry.row === error.row);
  if (rows.length) {
    const assignments = await chooseImportRoutes(rows, review.names);
    if (!assignments) return;
    if (assignments.size) parseEditedRow({ assignments });
  }
  if (!item || validation) {
    $("importErrorValidation").textContent =
      validation || "Không thể đọc dòng này; hãy kiểm tra lại nội dung.";
    return;
  }
  delete item._row;
  delete item._sheet;
  const merged = mergeIncidents([item]);
  try {
    await saveInc();
  } catch (error) {
    $("importErrorValidation").textContent = "Không lưu được dữ liệu đã sửa: " + error.message;
    return;
  }
  applyCompanies();
  renderAll();
  state.errors.splice(incidentImportEditIndex, 1);
  state.repaired++;
  state.refresh();
  closeImportError();
  toast(
    merged.added.length
      ? `Đã sửa và nhập dòng ${error.row} trong sheet “${error.sheet}”`
      : `Dòng ${error.row} đã hợp lệ nhưng trùng vụ đã có; dữ liệu được gộp`,
  );
}

async function onIncidentFile(e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    await withExcelImport(() => importIncidentsFile(f), true, [f.name]);
  } catch (err) {
    console.error(err);
    notifyUser("impIncMsg", "Lỗi khi nhập file: " + (err.message || String(err)), "text-red-700");
  } finally {
    e.target.value = "";
  }
}

export {
  applyRouteAliasIdx,
  onIncidentFile,
  closeImportError,
  editImportError,
  importIncidentsFile,
  saveImportError,
};
