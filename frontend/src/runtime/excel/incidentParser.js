import { importReviewView } from "../core/feedback.js";
import { $, cs, norm, pad, rk, uid } from "../core/format.js";
import { S } from "../core/state.js";
import { importedRouteNames } from "./coordinates.js";
import { isExcluded, isJunkRoute, regLookup, renameRoute } from "../routes/lookup.js";
import { FIELDS, LEVELS, normMg } from "../core/constants.js";
import { suggestLevel } from "../incidents/kind.js";
import { ROUTES, computeCoords } from "../routes/geometry.js";
import { parseMonthlySheet } from "./monthlyParser.js";

/** Chỉ dùng tên trong danh mục và file tuyến, tránh học lại tên sai từ vụ cũ. */
function buildRouteIndex() {
  const idx = new Map(),
    add = (n) => {
      n = renameRoute(String(n || "").replace(/\s+/g, " ").trim());
      if (!n || n.length > 60) return;
      const k = rk(n);
      if (k && !idx.has(k)) idx.set(k, n);
    };
  S.routeReg.forEach((r) => {
    add(r.road);
    add(r.route);
  });
  importedRouteNames().forEach(add);
  return idx;
}

function resolveHcm(text, idx) {
  const key = rk(text);
  const alias = (S.settings.routeAlias || {})[key];
  return (
    idx.get(rk(renameRoute(alias))) ||
    idx.get(key) ||
    idx.get("duonghochiminh") ||
    idx.get("hochiminh") ||
    idx.get("dhcm") ||
    idx.get("hcm") ||
    null
  );
}

const isHcm = (text) => /^(?:d|duong|ql)?(?:hcm|hochiminh)$/.test(rk(text));

function canonRoute(raw, idx) {
  if (isHcm(raw)) return resolveHcm(raw, idx);
  let s = renameRoute(
    String(raw ?? "")
      .replace(/\s+/g, " ")
      .replace(/[:;,.\s]+$/, "")
      .trim(),
  );
  if (!s) return "";
  const k = rk(s),
    ns = norm(s);
  const q = ns.match(/^(?:ql|quoc\s*lo)\s*\.?\s*(\d+)([a-z]?)(?![a-z0-9])/);
  if (q) {
    const n = q[1],
      sf = q[2];
    const kb = "ql" + n + sf.toLowerCase();
    if (idx.has(kb)) return idx.get(kb);
    if (n === "1" && /^a$/i.test(sf) && idx.has("ql1")) return idx.get("ql1");
    return "QL." + n + sf.toUpperCase();
  }
  const ct = ns.match(/^(?:ct|cao\s*toc)\s*\.?\s*0*(\d+)(?![a-z0-9])/);
  if (ct) {
    for (const c of ["ct" + ct[1], "ct0" + ct[1]]) if (idx.has(c)) return idx.get(c);
  }
  const al = (S.settings.routeAlias || {})[k];
  if (al) return renameRoute(al);
  if (idx.has(k)) return idx.get(k);
  return s;
}
const toInt = (v) => {
  const n = parseInt(String(v ?? "").replace(/[^\d\-]/g, ""), 10);
  return isNaN(n) || n < 0 ? 0 : n;
};
const normOffice = (v) => {
  const t = String(v ?? "");
  const m = t.match(/III[\s.\-]*([1-4])(?!\d)/i) || t.match(/^\s*([1-4])\s*$/);
  return m ? "III." + m[1] : "";
};
const normLevel = (v, d, i) => {
  const t = norm(v);
  if (/dac biet nghiem trong/.test(t)) return LEVELS[3];
  if (/rat nghiem trong/.test(t)) return LEVELS[2];
  if (/^it nghiem trong|it nghiem trong/.test(t)) return LEVELS[0];
  if (/nghiem trong/.test(t)) return LEVELS[1];
  return suggestLevel(d, i);
};
const ymdhm = (y, mo, d, h, mi) => `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}`;
const validYMD = (y, mo, d) => y >= 2000 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
/** Ngày giờ: chuỗi DD/MM/YYYY HH:mm, YYYY-MM-DD HH:mm, 14h30 07/11/2026, số ngày của Excel (serial), đối tượng Date */
function parseXlDate(v) {
  if (v instanceof Date) {
    return isNaN(v)
      ? null
      : {
          iso: ymdhm(v.getFullYear(), v.getMonth() + 1, v.getDate(), v.getHours(), v.getMinutes()),
          hasTime: true,
        };
  }
  if (typeof v === "number") {
    if (!isFinite(v) || v < 20000 || v > 80000) return null;
    const days = Math.floor(v),
      mins = Math.round((v - days) * 1440),
      d = new Date(Date.UTC(1899, 11, 30) + days * 86400000 + mins * 60000);
    return {
      iso: ymdhm(
        d.getUTCFullYear(),
        d.getUTCMonth() + 1,
        d.getUTCDate(),
        d.getUTCHours(),
        d.getUTCMinutes(),
      ),
      hasTime: mins > 0,
    };
  }
  let t = String(v ?? "").trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return parseXlDate(parseFloat(t));
  let x,
    r = null;
  const tm = (s) => {
    const y = s.match(/(\d{1,2})\s*(?:[:h]|giờ|gio|g)\s*(\d{1,2})/i);
    return y ? [+y[1], +y[2]] : null;
  };
  if ((x = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T,]+(.*))?$/))) {
    const h = x[4] ? tm(x[4]) : null;
    r = {
      y: +x[1],
      mo: +x[2],
      d: +x[3],
      h: h ? h[0] : 0,
      mi: h ? h[1] : 0,
      ht: !!h,
    };
  } else if (
    (x = t.match(
      /^(\d{1,2})\s*(?:[:h]|giờ|gio)\s*(\d{1,2})\s*(?:phút|phut|p)?[ ,]+(?:ngày|ngay)?\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\s*$/i,
    ))
  ) {
    r = { y: +x[5], mo: +x[4], d: +x[3], h: +x[1], mi: +x[2], ht: true };
  } else if ((x = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:[ T,]+(.*))?$/))) {
    const h = x[4] ? tm(x[4]) : null;
    r = {
      y: +x[3],
      mo: +x[2],
      d: +x[1],
      h: h ? h[0] : 0,
      mi: h ? h[1] : 0,
      ht: !!h,
    };
    if (r.mo > 12 && r.d <= 12) {
      const z = r.mo;
      r.mo = r.d;
      r.d = z;
    }
  } else if ((x = t.match(/(\d{1,2})\s*(?:tháng|thang)\s*(\d{1,2})\s*(?:năm|nam)\s*(\d{4})/i))) {
    const h = tm(t.replace(x[0], " "));
    r = {
      y: +x[3],
      mo: +x[2],
      d: +x[1],
      h: h ? h[0] : 0,
      mi: h ? h[1] : 0,
      ht: !!h,
    };
  }
  if (!r) return null;
  if (r.y < 100) r.y += 2000;
  if (!validYMD(r.y, r.mo, r.d) || r.h > 23 || r.mi > 59) return null;
  return { iso: ymdhm(r.y, r.mo, r.d, r.h, r.mi), hasTime: r.ht };
}

function parseXlTime(v) {
  if (typeof v === "number" && isFinite(v) && v >= 0) {
    const f = v - Math.floor(v),
      mins = Math.round(f * 1440);
    return mins > 0 || v === 0 ? [Math.floor(mins / 60) % 24, mins % 60] : null;
  }
  const y = String(v ?? "").match(/(\d{1,2})\s*(?:[:h]|giờ|gio|g)\s*(\d{1,2})?/i);
  return y ? [+y[1] % 24, y[2] ? +y[2] % 60 : 0] : null;
}

/** Nhận diện cột theo tên (khớp đúng tên cột file mẫu, hoặc gần đúng) */
const INC_COLS = [
  ["infraCause", /ket cau ha tang|do ha tang|co so ha tang/],
  ["narrative", /^dien bien|^noi dung|^mo ta|tom tat/],
  ["cause", /^nguyen nhan/],
  [
    "datetime",
    /^(ngay gio|ngay\/gio|ngay, gio|thoi gian|thoi diem|ngay thang nam|ngay xay ra|ngay thang)( |$|\()/,
  ],
  ["date", /^ngay( xay ra| tai nan)?( \(.*\))?$/],
  ["time", /^(gio|gio xay ra)( \(.*\))?$/],
  ["routeType", /^loai (duong|tuyen)/],
  ["route", /^(tuyen duong|ten tuyen|tuyen|quoc lo|duong|ma tuyen)( \(.*\))?$|^tuyen /],
  ["kmm", /^(ly trinh|vi tri)( \(km\+m\))?$/],
  ["km", /^km( xay ra)?( \(.*\))?$|^ly trinh \(km\)/],
  ["m", /^(m|met|\+m|\(m\)|ly trinh \(m\)|m xay ra)$/],
  ["lat", /vi do|^lat/],
  ["lng", /kinh do|^lng|^long/],
  ["level", /^(muc do|phan loai|tinh chat|loai tai nan)/],
  ["deaths", /^(so )?(nguoi )?(chet|tu vong)/],
  ["injured", /bi thuong|^thuong( tich)?$/],
  ["vehicles", /phuong tien/],
  ["roadCondition", /hien trang mat duong|tinh trang mat duong|^mat duong/],
  ["atgt", /he thong atgt|^atgt|bien bao/],
  ["office", /^(van phong|vp)( |$)/],
  ["mgmt", /hinh thuc quan ly|phuong thuc quan ly|quan ly tuyen/],
  ["project", /du an|nha dau tu|dnda|doanh nghiep/],
];

function incHeaderMap(row) {
  const cols = {},
    H = row.map((c) => norm(String(c ?? "").replace(/\s+/g, " "))),
    exact = {};
  FIELDS.forEach(([k, l]) => (exact[norm(l)] = k));
  H.forEach((h, i) => {
    if (h && exact[h] && cols[exact[h]] === undefined) cols[exact[h]] = i;
  });
  H.forEach((h, i) => {
    if (!h || Object.values(cols).includes(i)) return;
    for (const [k, re] of INC_COLS) {
      if (cols[k] === undefined && re.test(h)) {
        cols[k] = i;
        break;
      }
    }
  });
  return cols;
}

function detectIncHeader(aoa) {
  let best = null,
    bs = 0;
  for (let r = 0; r < Math.min(30, aoa.length); r++) {
    const cols = incHeaderMap(aoa[r] || []),
      n = Object.keys(cols).length;
    const ok =
      cols.route !== undefined &&
      (cols.km !== undefined || cols.kmm !== undefined) &&
      (cols.datetime !== undefined || cols.date !== undefined);
    if (ok && n > bs) {
      bs = n;
      best = { row: r, cols };
    }
  }
  return best;
}
/* ============ ĐỌC FILE BÁO CÁO DẠNG TỰ DO: ngày giờ, lý trình, tuyến nằm trong cột Ghi chú / diễn biến (nhận mọi bố cục) ============ */
const WORDNUM = {
  khong: 0,
  mot: 1,
  hai: 2,
  ba: 3,
  bon: 4,
  nam: 5,
  sau: 6,
  bay: 7,
  tam: 8,
  chin: 9,
  muoi: 10,
};
const numWord = (s) => {
  s = norm(String(s || ""));
  return /^\d+$/.test(s) ? +s : WORDNUM[s] !== undefined ? WORDNUM[s] : null;
};
/** Tìm ngày giờ trong đoạn văn: “Vào lúc 7h10' ngày 23/01/2019”, “10h00, ngày 02 tháng 01 năm 2025”, “5h 00 phút Ngày 20/01:2025”… */
function textDate(s, yearHint) {
  s = String(s || "");
  let m = s.match(
    /(?:ngày|ngay)\s*(\d{1,2})\s*(?:\/|-|\.|:|tháng|thang)\s*(\d{1,2})\s*(?:(?:\/|-|\.|:|năm|nam)\s*(\d{4}|\d{2})(?!\d))?/i,
  );
  if (!m) m = s.match(/(?<!\d)(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})(?!\d)/);
  if (!m) return null;
  let d = +m[1],
    mo = +m[2],
    y = m[3] ? +m[3] : yearHint || 0;
  if (y && y < 100) y += 2000;
  if (!y || !validYMD(y, mo, d)) return null;
  const before = s.slice(0, m.index),
    after = s.slice(m.index + m[0].length);
  let h = null,
    mi = 0;
  const re =
    /(\d{1,2})\s*(?:giờ|gio|h|g|:)\s*\.?\s*(\d{1,2})?(?!\d)|(?<![\d\/])(\d{1,2})\.(\d{2})(?!\d)/gi;
  const pick = (txt) => {
    let last = null,
      x;
    re.lastIndex = 0;
    while ((x = re.exec(txt))) {
      const hh = x[1] !== undefined ? +x[1] : +x[3],
        mm = x[1] !== undefined ? (x[2] !== undefined ? +x[2] : 0) : +x[4];
      if (hh <= 23 && mm <= 59) last = [hh, mm];
    }
    return last;
  };
  const t = pick(before) || pick(after);
  if (t) {
    h = t[0];
    mi = t[1];
  }
  return {
    iso: ymdhm(y, mo, d, h === null ? 0 : h, mi),
    hasTime: h !== null,
  };
}

function kmFromText(s) {
  s = String(s || "");
  let x = s.match(/km\s*(\d{1,4})\s*\+\s*(\d{1,3})/i);
  if (x) return { km: +x[1], m: +x[2] };
  x = s.match(/km\s*(\d{1,4})(?![\d+])/i);
  return x ? { km: +x[1], m: 0 } : null;
}
const VEH_KW = [
  [/ô tô con|xe con|taxi/i, "Ô tô con"],
  [/xe tải|ô tô tải|xe ben/i, "Xe tải"],
  [/xe khách|xe buýt|xe bus/i, "Xe khách"],
  [/container|đầu kéo|sơ mi rơ mooc|rơ moóc/i, "Xe container / đầu kéo"],
  [/bán tải/i, "Xe bán tải"],
  [/xe máy|mô tô|xe gắn máy|xe 2 bánh/i, "Xe máy"],
  [/xe đạp/i, "Xe đạp"],
  [/xe ba gác|xe ba bánh|xe lôi/i, "Xe ba gác"],
  [/người đi bộ|đi bộ/i, "Người đi bộ"],
  [/xe điện/i, "Xe điện"],
  [/ô tô|oto/i, "Ô tô"],
];
const vehFromText = (t) => {
  const out = [];
  VEH_KW.forEach(([re, n]) => {
    if (re.test(t) && !out.includes(n)) out.push(n);
  });
  if (out.includes("Ô tô") && out.length > 1) out.splice(out.indexOf("Ô tô"), 1);
  return out.join(", ");
};
/** Nhận tên tuyến từ một đoạn chữ ngắn: QL1, Quốc lộ 14G, HCM, TSĐ, cao tốc… (khớp về tên chuẩn trong danh mục tuyến) */
function resolveRouteLoose(text, idx) {
  const t = String(text || "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[:;,.\s]+$/, "")
    .trim();
  if (!t) return null;
  const n = norm(t);
  const q = n.match(/(?:^|[^a-z0-9])(?:ql|quoc lo)\s*\.?\s*(\d+)([a-z]?)(?![a-z0-9])/);
  if (q) return canonRoute("QL." + q[1] + q[2].toUpperCase(), idx);
  if (isHcm(t)) return resolveHcm(t, idx);
  const al = (S.settings.routeAlias || {})[rk(t)];
  if (al) return renameRoute(al);
  const k = rk(t);
  if (idx.has(k)) return idx.get(k);
  const find = (re) => {
    for (const v of idx.values()) if (re.test(norm(v))) return v;
    return null;
  };
  if (/(^|[^a-z])tsd([^a-z]|$)|truong son dong/.test(n))
    return find(/truong son dong/) || "Đường Trường Sơn Đông";
  if (/cao toc|^ct[ .]?\d/.test(n)) {
    const tk = n.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && w !== "cao" && w !== "toc");
    let best = null,
      bs = 0;
    idx.forEach((v) => {
      const nv = norm(v);
      if (!/^ct|cao toc/.test(nv)) return;
      const sc = tk.filter((w) => nv.includes(w)).length;
      if (sc > bs) {
        bs = sc;
        best = v;
      }
    });
    return bs >= 2 ? best : null;
  }
  const tk = n.split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  if (tk.length >= 2) {
    let best = null,
      bs = 0;
    idx.forEach((v) => {
      const nv = norm(v),
        sc = tk.filter((w) => nv.includes(w)).length;
      if (sc > bs) {
        bs = sc;
        best = v;
      }
    });
    if (bs >= 2 && bs >= tk.length - 1) return best;
  }
  return null;
}
/** Sheet “bộ khung” báo cáo: tìm cột Chết / Bị thương / Ghi chú / Vị trí nếu có */
function narHeader(aoa) {
  const cols = {};
  for (let r = 0; r < Math.min(aoa.length, 25); r++) {
    (aoa[r] || []).forEach((c, i) => {
      const h = norm(String(c ?? "").replace(/\s+/g, " ")).replace(/\s*\(\s*nguoi\s*\)$/, "");
      if (!h || h.length > 40) return;
      if (cols.deaths === undefined && /^(?:(?:so )?nguoi )?(chet|tu vong)$/.test(h))
        cols.deaths = i;
      else if (cols.injured === undefined && /^(?:(?:so )?nguoi )?bi thuong$/.test(h))
        cols.injured = i;
      else if (cols.loc === undefined && /(^|\b)(vi tri|dia diem|ly trinh)\b/.test(h)) cols.loc = i;
    });
  }
  return cols;
}
/** Đọc một sheet báo cáo dạng tự do → danh sách vụ + dòng lỗi */
function parseNarrativeSheet(aoa, sheetName, ctx) {
  const items = [],
    errs = [],
    idx = ctx.idx,
    r0 = ctx.r0 || 0;
  const head = aoa
    .slice(0, 14)
    .map((r) => (r || []).map((c) => String(c ?? "")).join(" "))
    .join(" | ");
  const yh = (head.match(/(?:năm|nam|\/|\.|-)\s*(20\d{2})(?!\d)/i) ||
    head.match(/(20\d{2})/) ||
    [])[1];
  const yearHint = yh ? +yh : new Date().getFullYear();
  const om =
    head.match(/(?:chi cục|văn phòng|van phong|chi cuc)[^|]{0,60}?III[\s.]*([1-4])(?!\d)/i) ||
    head.match(/III[\s.]*([1-4])(?!\d)/);
  const sheetOffice = om ? "III." + om[1] : ctx.fileOffice || "";
  const cols = narHeader(aoa);
  let ctxRoad = "",
    started = false,
    noTime = 0,
    noOffice = 0;
  for (let r = 0; r < aoa.length; r++) {
    const row = aoa[r] || [],
      cells = row.map((c) =>
        String(c ?? "")
          .replace(/\s+/g, " ")
          .trim(),
      ),
      c0 = cells[0] || "",
      c1 = cells[1] || "",
      all = cells.join(" | "),
      na = norm(all);
    if (!all.replace(/[|\s]/g, "")) continue;
    if (/tong cong|^\|?\s*cong\b|tong so\b/.test(norm(c0 + " " + c1)) || /^\*$/.test(c0)) continue;
    // văn bản diễn biến: ô chữ dài nhất
    let story = "",
      si = -1;
    cells.forEach((t, i) => {
      if (t.length > story.length && (/ngay\s*\d|km\s*\d/i.test(norm(t)) || t.length > 50)) {
        story = t;
        si = i;
      }
    });
    const loc =
      cols.loc !== undefined && cells[cols.loc] && kmFromText(cells[cols.loc])
        ? cells[cols.loc]
        : cells.find((t, i) => i !== si && kmFromText(t)) || story;
    const kmv = kmFromText(loc) || kmFromText(story) || kmFromText(all);
    const dt = textDate(story, yearHint) || textDate(all, yearHint);
    if (!(kmv && dt)) {
      if (/^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|XIII|XIV)$/.test(c0) && c1 && !kmv) ctxRoad = c1;
      else if (kmv && !dt && /\d/.test(c0) && story)
        errs.push({
          sheet: sheetName,
          row: r0 + r + 1,
          kind: "narrative",
          rawRow: row.slice(),
          sourceAoA: aoa,
          sourceIndex: r,
          narrativeContext: { idx, r0, fileOffice: ctx.fileOffice },
          msg:
            "có lý trình nhưng không tìm thấy ngày giờ trong dòng này: “" +
            story.slice(0, 60) +
            "…”",
        });
      continue;
    }
    started = true;
    // tuyến đường
    let route = null,
      rawRoute = "";
    for (let i = 0; i < Math.min(cells.length, 6) && !rawRoute; i++) {
      if (i === si || cells[i].length > 45 || isJunkRoute(cells[i])) {
        continue;
      }
      const candidate = resolveRouteLoose(cells[i], idx);
      // Giữ mã HCM chưa khớp để người dùng chọn, tránh lấy tuyến giao cắt trong diễn biến.
      if (isHcm(cells[i]) || (candidate && !isJunkRoute(candidate))) {
        route = candidate;
        rawRoute = cells[i];
      }
    }
    if (!rawRoute && ctxRoad) {
      route = resolveRouteLoose(ctxRoad, idx);
      if (isHcm(ctxRoad)) rawRoute = ctxRoad;
      else if (!route) {
        const name = ctxRoad.replace(/[:;,.\s]+$/, "");
        if (!isJunkRoute(name)) route = name;
      }
    }
    if (!route && !rawRoute) {
      const routeText = `${story} ${all}`
          .normalize("NFKC")
          .replace(/[\u200B-\u200D\u2060\uFEFF]/g, ""),
        q = routeText.match(/(?:^|[^a-z0-9])(?:ql|quoc\s*lo)\s*[.-]?\s*\d+[a-z]?/i);
      route = q ? resolveRouteLoose(q[0], idx) : null;
    }
    if (route && isJunkRoute(route)) route = null;
    // Chỉ suy từ diễn biến khi thiếu hẳn cột tương ứng.
    const casualtyCount = (column, pattern) => {
      if (column !== undefined) return toInt(row[column]);
      const match = story.match(pattern);
      return match ? numWord(match[1]) || 0 : 0;
    };
    const deaths = casualtyCount(
        cols.deaths,
        /(\d+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín)\s*(?:người)?\s*(?:bị\s*)?(?:chết|tử vong)/i,
      ),
      injured = casualtyCount(
        cols.injured,
        /(\d+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín)\s*(?:người)?\s*bị\s*thương/i,
      );
    const vehicles = vehFromText(story);
    const location = resolveImportLocation(
      ctx.reviewRoute,
      sheetName,
      r0 + r + 1,
      route,
      rawRoute || ctxRoad || route,
      dt,
      kmv,
      sheetOffice,
      "",
      { narrative: story, location: loc === story ? "" : loc, deaths, injured,
        vehicles, section: ctxRoad },
    );
    route = location.route;
    if (!route) {
      errs.push({
        sheet: sheetName,
        row: r0 + r + 1,
        kind: "narrative",
        rawRow: row.slice(),
        sourceAoA: aoa,
        sourceIndex: r,
        narrativeContext: { idx, r0, fileOffice: ctx.fileOffice },
        msg: "không xác định được tuyến đường (cần ghi QL1, QL.14G… hoặc có dòng tiêu đề tuyến phía trên)",
      });
      continue;
    }
    const office = location.office;
    if (!office) noOffice++;
    if (!dt.hasTime) noTime++;
    let lat = 0,
      lng = 0;
    const p = computeCoords(route, kmv.km, kmv.m);
    if (p) {
      lat = +p[0].toFixed(6);
      lng = +p[1].toFixed(6);
    }
    items.push({
      id: uid(),
      createdAt: new Date().toISOString(),
      datetime: dt.iso,
      route,
      routeType: /^CT/i.test(route) ? "Cao tốc" : "QL",
      km: kmv.km,
      m: kmv.m,
      lat,
      lng,
      level: suggestLevel(deaths, injured),
      deaths,
      injured,
      vehicles,
      roadCondition: "",
      atgt: "",
      cause: "",
      office,
      mgmt: "",
      project: "",
      ...location.fields,
      infraCause: "",
      narrative: cs(story),
      _row: r0 + r + 1,
      _sheet: sheetName,
    });
  }
  return { items, errs, noTime, noOffice, office: sheetOffice, started };
}
/** Phân loại sheet: báo cáo tháng mẫu Văn phòng (có phần A/B), số liệu tuyến (mẫu hệ thống) hoặc khác */
function classifySheet(aoa, name, fileOffice) {
  const top = aoa.slice(0, 30),
    hasTT = top.some((r) => /^TT$/i.test(String((r || [])[0] ?? "").trim())),
    has1 = top.some((r) => /^\(1\)$/.test(String((r || [])[0] ?? "").trim()));
  const ab = aoa
    .slice(0, 150)
    .some(
      (r) =>
        /^[AB]$/.test(String((r || [])[0] ?? "").trim()) &&
        /van phong|bot|doanh nghiep|du an|nha dau tu/.test(norm(String((r || [])[1] ?? ""))),
    );
  if (hasTT && has1 && ab) {
    const pr = parseMonthlySheet(aoa, name, fileOffice || "");
    if (pr && pr.office && pr.incidents.length) return "monthly";
  }
  const rt = top.some((r) => {
    const h = (r || []).map((c) => norm(String(c ?? "")));
    return (
      h.some((x) => /^ten (cao toc|quoc lo|thong tin tuyen)/.test(x)) &&
      h.some((x) => /^ly trinh (diem )?dau/.test(x)) &&
      h.some((x) => /^ly trinh (diem )?cuoi/.test(x))
    );
  });
  return rt ? "routes" : "";
}

function isNarrativeIncidentSheet(aoa, name) {
  const incidentTerms =
    /\b(tai nan giao thong|tai nan|tngt|va cham|tu vong|so nguoi chet|bi thuong|dien bien)\b/;
  if (incidentTerms.test(norm(name))) return true;
  if (aoa.some((row) => row.some((cell) => incidentTerms.test(norm(String(cell ?? "")))))) {
    return true;
  }
  const columns = narHeader(aoa);
  return columns.deaths !== undefined || columns.injured !== undefined;
}

function resolveImportLocation(
  review,
  sheet,
  row,
  detected,
  raw,
  dt,
  kmv,
  explicitOffice,
  fallback = "",
  details,
) {
  const assignment = review?.assignments?.get(sheet)?.get(row);
  const route = assignment?.route || detected;
  const office =
    assignment?.office ||
    explicitOffice ||
    (route && regLookup(route, null, kmv.km + kmv.m / 1000)?.office) ||
    fallback;
  review?.detect?.(sheet, row, route, raw, dt, kmv, office, details);
  return { route, office, fields: assignment?.fields };
}

function reviewMonthlyRoutes(sheets, office, review) {
  for (const sh of sheets) {
    parseMonthlySheet(sh.aoa, sh.name, office, review, sh.r0);
  }
}

function createRouteReview() {
  // A name appearing in older incidents alone is not a registered route.
  const names = [
    ...new Set(
      [
        ...(S.routeReg.length ? [] : ROUTES.map((r) => r.code)),
        ...S.routeReg.flatMap((r) => [r.road, r.route]),
        ...importedRouteNames(),
      ]
        .map(renameRoute)
        .filter((name) => !isJunkRoute(name) && !isExcluded(name)),
    ),
  ].sort((a, b) => a.localeCompare(b, "vi"));
  const known = new Set(names.map(rk));
  const rows = [];
  return {
    names,
    rows,
    known,
    detect(sheet, row, route, raw, dt, kmv, office, details) {
      const recognized = !isJunkRoute(route) && known.has(rk(renameRoute(route)));
      const segment = recognized && S.routeReg.length
        ? regLookup(route, office, kmv.km + kmv.m / 1000)
        : null;
      const reason = !recognized ? "Chưa khớp tên tuyến"
        : S.routeReg.length && !segment ? "Chưa khớp đoạn theo lý trình"
        : office && segment?.office && segment.office !== office ? "Khác Văn phòng quản lý"
        : !office ? "Thiếu Văn phòng" : "";
      if (!reason) return;
      rows.push({
        reason,
        details,
        sheet,
        row,
        raw,
        route,
        recognized,
        office,
        datetime: dt.iso,
        km: kmv.km,
        m: kmv.m,
      });
    },
  };
}

async function chooseImportRoutes(rows, names) {
  const dialog = $("importRoutesDialog"),
    body = $("importRoutesRows");
  $("importRoutesTitle").textContent =
    rows.length + " dòng Excel cần xác nhận tuyến hoặc Văn phòng QLĐB";
  const segments = S.routeReg.filter((r) => !isJunkRoute(r.route) && !isExcluded(r.route))
    .sort((a, b) => a.route.localeCompare(b.route, "vi", { numeric: true }) ||
      (a.kmFrom || 0) - (b.kmFrom || 0));
  importReviewView.publish({ names, rows, segments });
  // Finish this attempt before the browser dispatches its queued close event.
  const events = new AbortController();
  try {
    const apply = await new Promise((resolve) => {
      const finish = (event) => {
        event.preventDefault();
        resolve(event.type === "submit" && event.submitter?.value === "apply");
      };
      dialog.addEventListener("submit", finish, { signal: events.signal });
      dialog.addEventListener("cancel", finish, { signal: events.signal });
      dialog.showModal();
    });
    if (!apply) return null;
    const assignments = new Map();
    body.querySelectorAll("tr[data-review-row]").forEach((tr, index) => {
      const field = tr.querySelector('[data-field="route"]');
      const segment = segments[field.selectedOptions?.[0]?.dataset.segment];
      const route = segment ? renameRoute(segment.route) : field.value.trim();
      const office = segment?.office || tr.querySelector('[data-field="office"]')?.value || "";
      if (!route && !office) return;
      const { sheet, row } = rows[index];
      if (!assignments.has(sheet)) assignments.set(sheet, new Map());
      const fields = segment && {
        mgmt: normMg(segment.mgmt) || "",
        project: segment.project || "",
        company: segment.company || "",
        _assignedRoute: true,
      };
      assignments.get(sheet).set(row, { route, office, fields });
    });
    return assignments;
  } finally {
    events.abort();
    dialog.close();
    importReviewView.publish(null);
  }
}

export {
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
};
