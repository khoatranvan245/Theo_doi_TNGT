import { H_STATUS, findHandling } from "../incidents/blackspots.js";
import { projName } from "../routes/lookup.js";
import { autoNarrative, esc, fmtDT, fmtKm, fmtKmV, toast } from "../core/format.js";
import { suggestions } from "../analytics/alerts.js";
import { ensureLibrary } from "../core/libraries.js";
import { botData } from "../analytics/groups.js";
import { S } from "../core/state.js";
import { F, periodText } from "../analytics/filters.js";
import { GRP_LABEL } from "../core/constants.js";

function botSheets(B) {
  const rows = B.rows.map((e, i) => ({
    STT: i + 1,
    "Văn phòng QLĐB": e.office,
    "Doanh nghiệp dự án / Nhà đầu tư BOT": e.project,
    "Phạm vi quản lý": e.range,
    "Tuyến đường": [...e.routes].join("; "),
    "Số vụ TNGT": e.cases,
    "Số vụ có người chết": e.deathCases,
    "Số người chết": e.deaths,
    "Số người bị thương": e.injured,
    "Điểm hay xảy ra TNGT": e.black,
    "Điểm tiềm ẩn TNGT": e.pot,
    "Số vụ 30 ngày qua": e.last30,
  }));
  if (rows.length)
    rows.push({
      STT: "",
      "Văn phòng QLĐB": "",
      "Doanh nghiệp dự án / Nhà đầu tư BOT": "TỔNG CỘNG",
      "Phạm vi quản lý": "",
      "Tuyến đường": "",
      "Số vụ TNGT": B.tot.cases,
      "Số vụ có người chết": B.tot.deathCases,
      "Số người chết": B.tot.deaths,
      "Số người bị thương": B.tot.injured,
      "Điểm hay xảy ra TNGT": B.tot.black,
      "Điểm tiềm ẩn TNGT": B.tot.pot,
      "Số vụ 30 ngày qua": B.tot.last30,
    });
  const sp = B.spots.map((x, i) => {
    const h = findHandling(x) || {},
      it = x.items[0];
    return {
      STT: i + 1,
      "Phân loại": x.type,
      "Doanh nghiệp dự án / Nhà đầu tư BOT": projName(it),
      "Văn phòng QLĐB": x.office,
      "Tuyến đường": x.route,
      "Từ lý trình": fmtKmV(x.kmFrom),
      "Đến lý trình": fmtKmV(Math.max(x.kmTo, x.kmFrom)),
      "Số vụ TNGT": x.tn,
      "Số vụ có người chết": x.deathCases,
      "Số vụ va chạm": x.collisions,
      "Số người chết": x.deaths,
      "Số người bị thương": x.injured,
      "Điều kiện đạt (Điều 14)": x.rules.join("; "),
      "Đề nghị DNDA khắc phục (sơ bộ)":
        h.solution || suggestions(x.items).join("; "),
      "Trạng thái xử lý": h.status || H_STATUS[0],
      "Thời hạn hoàn thành": h.deadline || "",
    };
  });
  const ls = B.list.map((i, x) => ({
    STT: x + 1,
    "Thời gian": fmtDT(i.datetime),
    "Doanh nghiệp dự án / Nhà đầu tư BOT": projName(i),
    "Văn phòng QLĐB": i.office,
    "Tuyến đường": i.route,
    "Lý trình": fmtKm(i.km, i.m),
    "Số người chết": i.deaths,
    "Số người bị thương": i.injured,
    "Mức độ": i.level,
    "Loại phương tiện": i.vehicles,
    "Thiệt hại kết cấu hạ tầng": i.roadDamage || "",
    "Nguyên nhân": i.cause,
    "Đánh giá / kiến nghị": i.assessment || "",
    "Diễn biến": i.narrative || autoNarrative(i),
  }));
  return [
    ["BOT-DNDA tổng hợp", rows],
    ["BOT-DNDA điểm TNGT-tiềm ẩn", sp],
    ["BOT-DNDA vụ TNGT", ls],
  ];
}

async function exportBotXlsx() {
  if (!(await ensureLibrary("excel"))) return;
  const B = botData();
  if (!B.rows.length && !B.list.length) {
    toast("Chưa có số liệu TNGT của các đoạn BOT / DNDA");
    return;
  }
  const wb = XLSX.utils.book_new(),
    cfg = S.settings.cfg;
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      [S.settings.orgParent],
      [S.settings.orgName],
      [
        "TỔNG HỢP TNGT CÁC ĐOẠN TUYẾN DO NHÀ ĐẦU TƯ BOT / DOANH NGHIỆP DỰ ÁN QUẢN LÝ",
      ],
      [
        "Kỳ báo cáo: " +
          periodText() +
          (F.project ? "; DNDA: " + F.project : ""),
      ],
      [
        "Điểm hay xảy ra TNGT / điểm tiềm ẩn: quét " +
          (cfg.months || 12) +
          " tháng gần nhất, đoạn " +
          (cfg.segLen === 0.5 ? "500 m" : "1.000 m") +
          " (Điều 14 Thông tư 41/2024/TT-BGTVT)",
      ],
      [],
      ["Tổng số vụ TNGT", B.tot.cases],
      ["Số vụ có người chết", B.tot.deathCases],
      ["Số người chết", B.tot.deaths],
      ["Số người bị thương", B.tot.injured],
      ["Điểm hay xảy ra TNGT", B.tot.black],
      ["Điểm tiềm ẩn TNGT", B.tot.pot],
    ]),
    "Tổng hợp BOT",
  );
  botSheets(B).forEach(([n, r]) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r), n),
  );
  XLSX.writeFile(wb, "tong_hop_TNGT_BOT_DNDA.xlsx");
  toast("Đã xuất Excel riêng các đoạn BOT / DNDA");
}
/** Phụ lục in PDF: biểu tổng hợp riêng số liệu TNGT các dự án BOT để lập văn bản đôn đốc DNDA khắc phục */
function botHtml(B) {
  const cfg = S.settings.cfg,
    c = (v) => `<td class="c">${v}</td>`,
    cut = (s, n) => {
      s = String(s || "")
        .replace(/\s+/g, " ")
        .trim();
      return s.length > n ? s.slice(0, n) + "…" : s;
    };
  const t1 = `<table><tr><th>TT</th><th>Văn phòng QLĐB</th><th>Doanh nghiệp dự án / Nhà đầu tư BOT</th><th>Phạm vi quản lý</th><th>Số vụ</th><th>Vụ có người chết</th><th>Chết</th><th>Thương</th><th>Điểm hay xảy ra TNGT</th><th>Tiềm ẩn</th></tr>${B.rows.map((e, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(e.office)}</td><td><b>${esc(e.project)}</b></td><td>${esc(e.range || [...e.routes].join("; "))}</td>${c(e.cases)}${c(e.deathCases)}${c(e.deaths)}${c(e.injured)}${c(e.black)}${c(e.pot)}</tr>`).join("") || '<tr><td colspan="10" class="c">Không có số liệu</td></tr>'}${B.rows.length ? `<tr class="b"><td colspan="4">TỔNG CỘNG</td>${c(B.tot.cases)}${c(B.tot.deathCases)}${c(B.tot.deaths)}${c(B.tot.injured)}${c(B.tot.black)}${c(B.tot.pot)}</tr>` : ""}</table>`;
  const t2 = `<table><tr><th>TT</th><th>Phân loại</th><th>Doanh nghiệp dự án / Nhà đầu tư BOT</th><th>Tuyến – đoạn lý trình</th><th>Số vụ</th><th>Chết</th><th>Thương</th><th>Điều kiện đạt (Điều 14)</th><th>Đề nghị DNDA khắc phục (sơ bộ)</th></tr>${
    B.spots
      .map((x, i) => {
        const h = findHandling(x) || {};
        return `<tr><td class="c">${i + 1}</td><td>${esc(x.type)}</td><td>${esc(projName(x.items[0]))}</td><td>${esc(x.route)}<br>${fmtKmV(x.kmFrom)} – ${fmtKmV(Math.max(x.kmTo, x.kmFrom))}</td>${c(x.tn)}${c(x.deaths)}${c(x.injured)}<td>${esc(x.rules.join("; "))}</td><td>${esc(h.solution || suggestions(x.items).join("; "))}</td></tr>`;
      })
      .join("") ||
    '<tr><td colspan="9" class="c">Chưa có điểm hay xảy ra TNGT / điểm tiềm ẩn trên các đoạn BOT / DNDA</td></tr>'
  }</table>`;
  const t3 = `<table><tr><th>TT</th><th>Thời gian</th><th>Doanh nghiệp dự án / Nhà đầu tư BOT</th><th>Tuyến – lý trình</th><th>Chết</th><th>Thương</th><th>Phương tiện</th><th>Nguyên nhân / diễn biến tóm tắt</th></tr>${B.list.map((i, x) => `<tr><td class="c">${x + 1}</td><td>${fmtDT(i.datetime)}</td><td>${esc(projName(i))}</td><td>${esc(i.route)} ${fmtKm(i.km, i.m)}</td>${c(i.deaths)}${c(i.injured)}<td>${esc(i.vehicles)}</td><td>${esc(cut((i.cause ? i.cause + ". " : "") + (i.assessment || i.narrative || autoNarrative(i)), 260))}</td></tr>`).join("") || '<tr><td colspan="8" class="c">Không có vụ TNGT</td></tr>'}</table>`;
  return `<div class="ap"><h2>PHỤ LỤC – TỔNG HỢP TNGT CÁC ĐOẠN TUYẾN DO NHÀ ĐẦU TƯ BOT / DOANH NGHIỆP DỰ ÁN (DNDA) QUẢN LÝ</h2>
  <p class="sub">(Kỳ báo cáo: ${periodText()}${F.office ? "; văn phòng " + esc(F.office) : ""}${F.project ? "; DNDA: " + esc(F.project) : ""}. Điểm hay xảy ra TNGT / điểm tiềm ẩn: quét ${cfg.months || 12} tháng gần nhất, đoạn ${cfg.segLen === 0.5 ? "500 m" : "1.000 m"} theo Điều 14 Thông tư 41/2024/TT-BGTVT.)</p>
  <p><b>Biểu 1.</b> Tổng hợp TNGT theo từng Nhà đầu tư BOT / Doanh nghiệp dự án</p>${t1}
  <p><b>Biểu 2.</b> Điểm hay xảy ra TNGT, điểm tiềm ẩn TNGT trên các đoạn BOT / DNDA và đề nghị khắc phục</p>${t2}
  <p><b>Biểu 3.</b> Danh sách các vụ TNGT trên các đoạn BOT / DNDA</p>${t3}</div>`;
}
/** Bảng so sánh Nhóm A – Nhóm B cho báo cáo in */
function groupTableHtml(g) {
  const c = (v) => `<td class="c">${v}</td>`,
    row = (k) => {
      const s = g.G[k];
      return `<tr><td>${esc(GRP_LABEL[k])}</td>${c(s.cases)}${c(s.deathCases)}${c(s.deaths)}${c(s.injured)}${c(s.black)}${c(s.pot)}</tr>`;
    };
  const T = [
    "cases",
    "deathCases",
    "deaths",
    "injured",
    "black",
    "pot",
  ].map((k) => g.G.A[k] + g.G.B[k] + g.G.U[k]);
  return `<table><tr><th>Nhóm đơn vị quản lý tuyến</th><th>Số vụ</th><th>Vụ có người chết</th><th>Chết</th><th>Thương</th><th>Điểm hay xảy ra TNGT</th><th>Tiềm ẩn</th></tr>${row("A")}${row("B")}${g.G.U.cases || g.G.U.black || g.G.U.pot ? row("U") : ""}<tr class="b"><td>Cộng</td>${T.map(c).join("")}</tr></table>`;
}

export { botHtml, botSheets, exportBotXlsx, groupTableHtml };
