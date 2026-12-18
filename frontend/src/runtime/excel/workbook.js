import { ensureLibrary } from "../core/libraries.js";
import { FIELDS } from "../core/constants.js";

/* ============ NHẬP VỤ TNGT HÀNG LOẠT TỪ EXCEL / CSV (đọc mọi định dạng ngày giờ, lý trình, tên tuyến; báo lỗi từng dòng) ============ */
async function readWorkbookFile(f) {
  const buf = await f.arrayBuffer();
  if (/\.csv$/i.test(f.name || "")) {
    const t = new TextDecoder("utf-8").decode(buf).replace(/^\uFEFF/, "");
    return XLSX.read(t, { type: "string", raw: true });
  }
  // SheetJS only exposes column visibility in !cols with cellStyles enabled.
  return XLSX.read(buf, { type: "array", cellDates: false, cellStyles: true });
}

function visibleSheetRows(ws) {
  const rows = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    defval: "",
    raw: true,
    blankrows: true,
  });
  // !cols uses absolute Excel indices. Keep original row numbers for import errors.
  const columns = ws["!cols"];
  if (!columns?.some(column => column?.hidden)) return rows;
  const start = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]).s.c : 0;
  return rows.map(row => row.filter((_, i) => !columns[start + i]?.hidden));
}

async function downloadTemplate() {
  if (!(await ensureLibrary("excel"))) return;
  const ws = XLSX.utils.aoa_to_sheet([
    FIELDS.map((f) => f[1]),
    [
      "2026-11-07 14:30",
      "QL1A",
      "QL",
      1010,
      250,
      "",
      "",
      "Nghiêm trọng",
      1,
      2,
      "Xe máy, Ô tô con",
      "Tốt",
      "Đầy đủ",
      "Chạy quá tốc độ",
      "III.1",
      "Quản lý trực tiếp",
      "",
      "",
      "",
    ],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "TNGT");
  XLSX.writeFile(wb, "mau_nhap_TNGT.xlsx");
}

export { downloadTemplate, readWorkbookFile, visibleSheetRows };
