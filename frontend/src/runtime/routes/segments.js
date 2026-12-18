import { S } from "../core/state.js";
import { isExcluded, isJunkRoute, mk, regKey, renameRoute } from "./lookup.js";
import { norm } from "../core/format.js";
import { MG_B, MG_D, normMg } from "../core/constants.js";
import { kmCellVal, num } from "../excel/coordinates.js";

/** Khóa nhận diện một dòng số liệu tuyến (dùng để không nạp lại dòng đã xóa / đã sửa) */
function rowIdKey(sh, row) {
  const m = S.routeMap[mk(sh)] || {},
    idc = ["name", "desc", "kmStart", "kmEnd", "km", "lat", "lng"]
      .map((k) => m[k])
      .filter((v) => v !== "" && v !== undefined && v !== null)
      .map(Number)
      .filter((n) => !isNaN(n));
  const cell = (v) => norm(String(v ?? "").replace(/\s+/g, " ")),
    k = (idc.length ? idc.map((c) => cell(row[c])) : row.map(cell)).join(
      "|",
    );
  return k.replace(/\|/g, "") === "" ? "" : k;
}
/** Chuyển một dòng số liệu tuyến thành một đoạn của Danh mục tuyến (null nếu dòng không hợp lệ) */
/** Tuyến chính (để nhóm / tra cứu) từ tên thông tin tuyến: “QL.1 - Đà Nẵng (BOT)” → “QL.1”; “Hầm Hải Vân (BOT Đèo Cả)” → “Hầm Hải Vân” */
function deriveRoad(name) {
  const c = String(name || "")
      .normalize("NFC")
      .replace(/\([^()]*\)/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
    m = c.match(/^((?:QL|ĐT|DT)\.\s*[^-]+?|Đường\s+[^-]+?)\s+-\s+.+$/);
  return (m ? m[1] : c).trim();
}

function regEntryFromRow(sh, m, r) {
  const G = (k) =>
    m[k] !== "" && m[k] !== undefined && m[k] !== null ? m[k] : null;
  if (G("name") === null && G("desc") === null) return null;
  const sameCol =
    G("desc") !== null && (G("name") === null || G("name") === G("desc")); // file chỉ có một cột “Tên thông tin tuyến”: giữ nguyên tên trong file
  const rawName = String(r[sameCol ? G("desc") : G("name")] ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  const road = sameCol ? deriveRoad(rawName) : renameRoute(rawName);
  if (
    !road ||
    rawName.length > 160 ||
    isExcluded(road) ||
    isJunkRoute(road) ||
    isJunkRoute(rawName)
  )
    return null;
  const ot = G("office") !== null ? String(r[G("office")] ?? "") : "",
    mt = G("mgmt") !== null ? String(r[G("mgmt")] ?? "") : "",
    pj =
      G("project") !== null ? String(r[G("project")] ?? "").trim() : "",
    desc =
      G("desc") !== null
        ? sameCol
          ? rawName
          : renameRoute(String(r[G("desc")] ?? "").normalize("NFC"))
        : "",
    unit = G("unit") !== null ? String(r[G("unit")] ?? "") : "",
    rt = G("rtype") !== null ? String(r[G("rtype")] ?? "") : "";
  const mo = (ot || unit).match(/III\.?\s*([1-4])/i),
    office = mo ? "III." + mo[1] : sh.office || "",
    route = sameCol
      ? String(rawName)
          .replace(/\([^()]*\)/g, " ")
          .replace(/\s+/g, " ")
          .trim()
      : desc
        ? routeBase(desc, road)
        : road;
  const d = desc ? mgFromDesc(desc) : null,
    botUnit = /doanh nghiep|du an|bot|nha dau tu/.test(norm(unit));
  let mg = normMg(mt),
    project = pj;
  if (d) {
    mg = MG_B;
    if (!project) project = d.project;
  } else if (botUnit) {
    mg = MG_B;
    if (!project) project = "Doanh nghiệp dự án";
  }
  if (!mg && project && normMg(project) === MG_B) mg = MG_B;
  const kf = G("kmStart") !== null ? kmCellVal(r[G("kmStart")]) : null,
    kt = G("kmEnd") !== null ? kmCellVal(r[G("kmEnd")]) : null,
    len = G("len") !== null ? num(r[G("len")]) : null;
  const clean = String(desc)
      .replace(/\([^()]*\)/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
    isBranch = sameCol
      ? false
      : /nhanh|gom/.test(norm(rt)) ||
        /nut giao/.test(norm(desc)) ||
        (clean !== "" &&
          norm(clean) !== norm(route) &&
          norm(clean) !== norm(road));
  return {
    gk: [norm(route), office, kf ?? "", kt ?? "", desc].join("|"),
    road,
    route,
    office,
    mgRaw: mg,
    mgmt: mg || MG_D,
    project,
    kmFrom: kf,
    kmTo: kt,
    len,
    label: desc,
    main: !isBranch,
    src: sh.file || "",
  };
}
const routeRowRemoveReg = (sh, gk) => {
  S.routeReg = S.routeReg.filter(
    (x) =>
      !(
        ((x.src || "") === (sh.file || "") && regKey(x) === gk) ||
        x.origKey === gk
      ),
  );
};
const findRegOfRow = (sh, gk) =>
  S.routeReg.find(
    (x) =>
      ((x.src || "") === (sh.file || "") && regKey(x) === gk) ||
      x.origKey === gk,
  );
/* ---- Danh mục tuyến theo Văn phòng / hình thức quản lý ---- */
function mgFromDesc(desc) {
  const ps = String(desc).match(/\(([^)]*)\)/g) || [];
  for (const p of ps) {
    const t = p.slice(1, -1).trim();
    if (/bot|ppp|nha dau tu|doanh nghiep/.test(norm(t))) {
      let proj = t;
      if (norm(t) === "bot") {
        const rest = String(desc)
          .replace(/\([^()]*\)/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .replace(/^(QL\.\s*\S+|CT\.)\s*-?\s*/i, "")
          .trim();
        proj = "BOT" + (rest ? " " + rest : "");
      }
      return { mg: MG_B, project: proj };
    }
  }
  return null;
}
/** Tên tuyến đường tổng hợp: bỏ phần ngoặc (BOT…, Nút giao…) và gộp các đường nhánh/nút giao về tuyến chính */
function routeBase(desc, road) {
  const rd = String(road || "")
    .replace(/\s+/g, " ")
    .trim();
  let s = String(desc || "")
    .replace(/\([^()]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return rd;
  if (norm(s) === norm(rd)) return rd || s;
  const m = s
    .replace(/\s+-\s+(NG\.|Nút|Nhánh|Đường|Tuyến cũ|Đoạn nối).*$/i, "")
    .trim();
  return m || s;
}

export { findRegOfRow, regEntryFromRow, routeRowRemoveReg, rowIdKey };
