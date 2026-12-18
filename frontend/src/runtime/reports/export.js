import { ensureLibrary } from "../core/libraries.js";
import { incClass, spotMap } from "../incidents/list.js";
import { $, esc, fmtDT, fmtKm, fmtKmV, toast } from "../core/format.js";
import { incRows } from "../incidents/export.js";
import { ensureExcelData } from "../excel/load.js";
import { F, currentAlerts, currentSpots, filtered, groupStats, periodText } from "../analytics/filters.js";
import { S } from "../core/state.js";
import { BD_LABEL, GRP_LABEL, GRP_SHORT, OFFICES } from "../core/constants.js";
import { botData, scopeText } from "../analytics/groups.js";
import { yoyPrintHtml, yoySheetRows } from "../dashboard/yearComparison.js";
import { routeDashData, sumG } from "../dashboard/routeSummary.js";
import { mgText } from "../routes/lookup.js";
import { suggestions } from "../analytics/alerts.js";
import { currentComparison } from "../comparison.js";
import { pctTxt } from "../analytics/periods.js";
import { botHtml, botSheets, groupTableHtml } from "./bot.js";
import { incKind } from "../incidents/kind.js";

/* ============ BÁO CÁO ============ */
async function exportReportXlsx() {
  if (!(await ensureLibrary("excel"))) return;
  if ($("rIncRoutes").checked && !(await ensureExcelData("sheets"))) return;
  const list = filtered(),
    wb = XLSX.utils.book_new(),
    bs = currentSpots();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      [S.settings.orgParent],
      [S.settings.orgName],
      ["BÁO CÁO TÌNH HÌNH TAI NẠN GIAO THÔNG"],
      ["Kỳ báo cáo: " + periodText()],
      [],
      ["Tổng số vụ", list.length],
      ["Số người chết", list.reduce((s, i) => s + i.deaths, 0)],
      ["Số người bị thương", list.reduce((s, i) => s + i.injured, 0)],
      [
        "Số điểm hay xảy ra TNGT",
        bs.filter((b) => b.type === BD_LABEL).length,
      ],
      ["Số điểm tiềm ẩn", bs.filter((b) => b.type !== BD_LABEL).length],
      ["Phạm vi nhóm quản lý tuyến", scopeText()],
    ]),
    "Tổng hợp",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(yoySheetRows()),
    "So sánh năm - tháng liền kề",
  );
  (function () {
    const g = groupStats(),
      r = (k) => ({
        "Nhóm đơn vị quản lý tuyến": GRP_LABEL[k],
        "Số vụ": g.G[k].cases,
        "Số vụ có người chết": g.G[k].deathCases,
        "Số người chết": g.G[k].deaths,
        "Số người bị thương": g.G[k].injured,
        "Điểm hay xảy ra TNGT": g.G[k].black,
        "Điểm tiềm ẩn": g.G[k].pot,
        "Số vụ 30 ngày qua": g.G[k].last30,
      });
    const rows = [r("A"), r("B")];
    if (g.G.U.cases || g.G.U.black || g.G.U.pot) rows.push(r("U"));
    rows.push({
      "Nhóm đơn vị quản lý tuyến": "CỘNG",
      "Số vụ": rows.reduce((s, x) => s + x["Số vụ"], 0),
      "Số vụ có người chết": rows.reduce(
        (s, x) => s + x["Số vụ có người chết"],
        0,
      ),
      "Số người chết": rows.reduce((s, x) => s + x["Số người chết"], 0),
      "Số người bị thương": rows.reduce(
        (s, x) => s + x["Số người bị thương"],
        0,
      ),
      "Điểm hay xảy ra TNGT": rows.reduce(
        (s, x) => s + x["Điểm hay xảy ra TNGT"],
        0,
      ),
      "Điểm tiềm ẩn": rows.reduce((s, x) => s + x["Điểm tiềm ẩn"], 0),
      "Số vụ 30 ngày qua": rows.reduce(
        (s, x) => s + x["Số vụ 30 ngày qua"],
        0,
      ),
    });
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rows),
      "Tổng hợp Nhóm A-B",
    );
    const off = [
      ...OFFICES,
      ...Object.keys(g.OFF).filter((o) => !OFFICES.includes(o)),
    ]
      .filter((o) => g.OFF[o])
      .map((o) => {
        const A = g.OFF[o].A,
          B = g.OFF[o].B;
        return {
          "Văn phòng QLĐB": o,
          "Nhóm A - Số vụ": A.cases,
          "Nhóm A - Chết": A.deaths,
          "Nhóm A - Thương": A.injured,
          "Nhóm A - Điểm hay xảy ra TNGT": A.black,
          "Nhóm A - Tiềm ẩn": A.pot,
          "Nhóm B (BOT/DNDA) - Số vụ": B.cases,
          "Nhóm B - Chết": B.deaths,
          "Nhóm B - Thương": B.injured,
          "Nhóm B - Điểm hay xảy ra TNGT": B.black,
          "Nhóm B - Tiềm ẩn": B.pot,
        };
      });
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(off),
      "Nhóm A-B theo Văn phòng",
    );
  })();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(routeDashData(list).flat),
    "Theo tuyến - QLTT và BOT",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(incRows(list)),
    "Danh sách vụ TNGT",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      bs.map((b, i) => ({
        STT: i + 1,
        "Phân loại": b.type,
        "Cấp độ cảnh báo": b.alert,
        Tuyến: b.route,
        "Từ lý trình": fmtKmV(b.kmFrom),
        "Đến lý trình": fmtKmV(Math.max(b.kmTo, b.kmFrom)),
        "Số vụ": b.cases,
        "Số người chết": b.deaths,
        "Số người bị thương": b.injured,
        "Văn phòng": b.office,
        "Nhóm quản lý": GRP_SHORT[b.grp],
        "Đơn vị quản lý tuyến": mgText(b.items[0]),
        "Gợi ý xử lý": suggestions(b.items).join("; "),
      })),
    ),
    "Điểm hay xảy ra TNGT - tiềm ẩn",
  );
  const t = currentComparison();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      t.r.rows.map((r) => ({
        "Chỉ tiêu": r.label,
        "Kỳ hiện tại": r.cur,
        "Cùng kỳ năm trước": r.prev,
        "Chênh lệch": r.diff,
        "% tăng/giảm": pctTxt(r.pct),
      })),
    ),
    "So sánh cùng kỳ",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      currentAlerts().map((a, i) => ({
        STT: i + 1,
        "Cấp độ": a.level,
        Tuyến: a.route,
        Đoạn: fmtKm(a.from, 0) + " – " + fmtKm(a.to, 0),
        "30 ngày qua": a.cur,
        "30 ngày trước": a.prev,
        "Số người chết": a.deaths,
        "Số người bị thương": a.injured,
        "Đơn vị quản lý tuyến": a.mg,
        "Gợi ý giải pháp": a.sug.join("; "),
      })),
    ),
    "Cảnh báo",
  );
  if ($("rIncRoutes").checked)
    S.routeSheets.forEach((sh, i) =>
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.aoa_to_sheet(sh.aoa),
        ("Tuyến " + (sh.office || "") + " " + sh.name).slice(0, 31),
      ),
    );
  if ($("rIncBot").checked)
    botSheets(botData()).forEach(([n, r]) =>
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r), n),
    );
  XLSX.writeFile(wb, "bao_cao_TNGT_Khu_III.xlsx");
  toast("Đã xuất file Excel");
}

function printReport(mode) {
  const list = filtered().slice().sort((a, b) =>
      a.datetime.localeCompare(b.datetime),
    ),
    bs = currentSpots(),
    al = currentAlerts();
  const SM = spotMap(bs);
  const RD = routeDashData(list);
  const d = new Date(),
    st = S.settings,
    deaths = list.reduce((s, i) => s + i.deaths, 0),
    inj = list.reduce((s, i) => s + i.injured, 0);
  const t = currentComparison();
  const GSp = groupStats(),
    BOT = botData(GSp);
  const tl =
    t.type === "month"
      ? `tháng ${t.n}/${t.y}`
      : t.type === "quarter"
        ? `quý ${t.n}/${t.y}`
        : `năm ${t.y}`;
  const headP = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Báo cáo TNGT</title><style>
  @page{size:A4;margin:20mm 15mm 20mm 25mm} body{font-family:'Times New Roman',serif;font-size:13pt;line-height:1.35;color:#000}
  .hd{display:flex;justify-content:space-between;text-align:center}.hd div{width:48%}.b{font-weight:bold}.u{text-decoration:underline}
  h1{text-align:center;font-size:14pt;margin:14px 0 2px}.c{text-align:center}
  table{border-collapse:collapse;width:100%;font-size:11pt;margin:6px 0}th,td{border:1px solid #000;padding:3px 4px;vertical-align:top}th{text-align:center}
  h2{font-size:13pt;margin:12px 0 4px}.pb{page-break-before:always}.ap table{font-size:10pt}.ap p{margin:8px 0 3px}.sub{font-size:10.5pt;font-style:italic;text-align:center}.b td{font-weight:bold}.sig{display:flex;justify-content:space-between;margin-top:18px;page-break-inside:avoid}.sig div{width:48%;text-align:center}
  </style></head><body>
  <div class="hd"><div><img src="${LOGO_SRC}" style="height:60px;margin-bottom:2px" alt=""><br>${esc(st.orgParent)}<br><span class="b">${esc(st.orgName)}</span><br>————<br>Số: ${esc(st.docNo)}</div>
  <div><span class="b">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</span><br><span class="b u">Độc lập – Tự do – Hạnh phúc</span><br><i>${esc(st.place)}, ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}</i></div></div>
  `;
  const bodyP = `<h1>BÁO CÁO</h1><div class="c b">Tình hình tai nạn giao thông và điểm hay xảy ra TNGT, điểm tiềm ẩn TNGT</div><div class="c"><i>(Kỳ báo cáo: ${periodText()}${F.route ? "; tuyến " + esc(F.route) : ""}${F.office ? "; văn phòng " + F.office : ""})</i></div>
  <h2>I. TÌNH HÌNH CHUNG</h2><p>Tổng số <b>${list.length}</b> vụ TNGT; làm chết <b>${deaths}</b> người, bị thương <b>${inj}</b> người; có <b>${bs.filter((b) => b.type === BD_LABEL).length}</b> điểm hay xảy ra TNGT và <b>${bs.filter((b) => b.type !== BD_LABEL).length}</b> điểm tiềm ẩn TNGT (12 tháng gần nhất, đoạn 1 km).</p>
  <h2>I.1. TỔNG HỢP THEO TÊN CÁC TUYẾN ĐƯỜNG; CHI TIẾT TUYẾN QUẢN LÝ TRỰC TIẾP VÀ TUYẾN DOANH NGHIỆP DỰ ÁN / BOT</h2>
  <table><tr><th rowspan="2">TT</th><th rowspan="2">Tên tuyến đường</th><th colspan="4">Văn phòng QLĐB quản lý trực tiếp</th><th colspan="5">Doanh nghiệp dự án / BOT</th><th colspan="3">Tổng</th></tr>
  <tr><th>Vụ</th><th>Chết</th><th>Thương</th><th>Điểm hay xảy ra TNGT</th><th>Dự án</th><th>Vụ</th><th>Chết</th><th>Thương</th><th>Điểm hay xảy ra TNGT</th><th>Vụ</th><th>Chết</th><th>Thương</th></tr>
  ${RD.D.rows.map((e, i) => `<tr><td class="c">${i + 1}</td><td>${esc(e.route)}</td><td class="c">${e.D.cases}</td><td class="c">${e.D.deaths}</td><td class="c">${e.D.injured}</td><td class="c">${e.D.black}</td><td>${esc([...e.projects].join("; "))}</td><td class="c">${e.B.cases}</td><td class="c">${e.B.deaths}</td><td class="c">${e.B.injured}</td><td class="c">${e.B.black}</td><td class="c">${sumG(e).cases}</td><td class="c">${sumG(e).deaths}</td><td class="c">${sumG(e).injured}</td></tr>`).join("") || '<tr><td colspan="14" class="c">Không có</td></tr>'}</table>
  <h2>I.2. PHÂN TÁCH SỐ LIỆU THEO NHÓM ĐƠN VỊ QUẢN LÝ TUYẾN (NHÓM A: VĂN PHÒNG QLĐB TRỰC TIẾP; NHÓM B: NHÀ ĐẦU TƯ BOT / DNDA)</h2>
  ${groupTableHtml(GSp)}
  <h2>II. SO SÁNH VỚI CÙNG KỲ NĂM TRƯỚC (${tl})</h2>
  <table><tr><th>Chỉ tiêu</th><th>Kỳ này</th><th>Cùng kỳ</th><th>Chênh lệch</th><th>% tăng/giảm</th></tr>${t.r.rows.map((r) => `<tr><td>${r.label}</td><td class="c">${r.cur}</td><td class="c">${r.prev}</td><td class="c">${r.diff > 0 ? "+" : ""}${r.diff}</td><td class="c">${pctTxt(r.pct)}</td></tr>`).join("")}</table>
  ${yoyPrintHtml()}
  <h2>III. DANH SÁCH ĐIỂM HAY XẢY RA TNGT, ĐIỂM TIỀM ẨN TNGT</h2>
  <table><tr><th>TT</th><th>Phân loại</th><th>Tuyến</th><th>Đơn vị quản lý tuyến</th><th>Đoạn lý trình</th><th>Số vụ</th><th>Chết</th><th>Thương</th><th>Văn phòng</th><th>Cảnh báo</th></tr>${bs.map((b, i) => `<tr><td class="c">${i + 1}</td><td>${b.type}</td><td>${esc(b.route)}</td><td>${esc(mgText(b.items[0]))}</td><td>${fmtKmV(b.kmFrom)} – ${fmtKmV(Math.max(b.kmTo, b.kmFrom))}</td><td class="c">${b.cases}</td><td class="c">${b.deaths}</td><td class="c">${b.injured}</td><td class="c">${esc(b.office)}</td><td>${b.alert}</td></tr>`).join("") || '<tr><td colspan="10" class="c">Không có</td></tr>'}</table>
  <h2>IV. DANH SÁCH CÁC VỤ TNGT</h2>
  <table><tr><th>TT</th><th>Thời gian</th><th>Tuyến – Lý trình</th><th>Mức độ</th><th>Chết</th><th>Thương</th><th>Phương tiện</th><th>Mặt đường / ATGT</th><th>VP</th><th>Đơn vị quản lý tuyến</th><th>Phân loại (Điều 14)</th></tr>${list.map((i, x) => `<tr><td class="c">${x + 1}</td><td>${fmtDT(i.datetime)}</td><td>${esc(i.route)} ${fmtKm(i.km, i.m)}</td><td>${esc(i.level)}</td><td class="c">${i.deaths}</td><td class="c">${i.injured}</td><td>${esc(i.vehicles)}</td><td>${esc(i.roadCondition)} / ${esc(i.atgt)}</td><td class="c">${esc(i.office)}</td><td>${esc(mgText(i))}</td><td>${esc(incKind(i))}; ${esc(incClass(i, SM).label)}</td></tr>`).join("")}</table>
  <h2>V. CẢNH BÁO VÀ KIẾN NGHỊ GIẢI PHÁP ATGT SƠ BỘ</h2>
  ${al.length ? `<table><tr><th>TT</th><th>Tuyến – Đoạn</th><th>30 ngày qua</th><th>Kỳ trước</th><th>Giải pháp</th></tr>${al.map((a, i) => `<tr><td class="c">${i + 1}</td><td>${esc(a.route)}<br>${fmtKm(a.from, 0)} – ${fmtKm(a.to, 0)}</td><td class="c">${a.cur}</td><td class="c">${a.prev}</td><td>${esc(a.sug.join("; "))}</td></tr>`).join("")}</table>` : "<p>Không có đoạn tuyến tăng đột biến trong 30 ngày qua.</p>"}
  `;
  const sigP = `<div class="sig"><div><i>Nơi nhận:</i><br>- Như trên;<br>- Lưu: VT, TCGT.</div><div class="b">${esc(st.signer)}<br><br><br><br>${esc(st.signerName)}</div></div>`;
  const tailP = `<script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></body></html>`;
  const botTitle = `<h1>BÁO CÁO</h1><div class="c b">Tổng hợp tai nạn giao thông trên các đoạn tuyến do Nhà đầu tư BOT / Doanh nghiệp dự án (DNDA) quản lý</div><div class="c"><i>(Kỳ báo cáo: ${periodText()}${F.office ? "; văn phòng " + esc(F.office) : ""}${F.project ? "; DNDA: " + esc(F.project) : ""})</i></div>`;
  const incBot = mode === "bot" || ($("rIncBot") && $("rIncBot").checked),
    BOTH = incBot ? botHtml(BOT) : "";
  const html =
    mode === "bot"
      ? headP +
        botTitle +
        BOTH.replace(
          '<div class="ap"><h2>PHỤ LỤC – TỔNG HỢP TNGT CÁC ĐOẠN TUYẾN DO NHÀ ĐẦU TƯ BOT / DOANH NGHIỆP DỰ ÁN (DNDA) QUẢN LÝ</h2>',
          '<div class="ap">',
        ) +
        sigP +
        tailP
      : headP +
        bodyP +
        sigP +
        (incBot ? '<div class="pb">' + BOTH + "</div>" : "") +
        tailP;
  const w = window.open("", "_blank");
  if (!w) {
    toast("Trình duyệt chặn cửa sổ bật lên – hãy cho phép pop-up");
    return;
  }
  w.document.write(html);
  w.document.close();
}

const LOGO_SRC =
  "data:image/png;base64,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";

export { exportReportXlsx, printReport };
