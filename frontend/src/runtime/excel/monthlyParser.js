import { cs, fmtD, norm, pad } from "../core/format.js";
import { computeCoords } from "../routes/geometry.js";
import { MG_B, MG_D, normMg } from "../core/constants.js";
import { suggestLevel } from "../incidents/kind.js";
import { regLookup } from "../routes/lookup.js";
import { S } from "../core/state.js";

/* ============ BÁO CÁO TNGT THÁNG (file mẫu của các Văn phòng) ============ */
const ROMAN_RE = /^(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)$/;

const cn = (v) => {
  if (v == null || v === "") return 0;
  const n = parseFloat(String(v).replace(",", "."));
  return isNaN(n) ? 0 : n;
};
const isX = (v) => /^x$/i.test(String(v ?? "").trim());
const titleVi = (s) =>
  String(s)
    .toLocaleLowerCase("vi")
    .replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toLocaleUpperCase("vi"));
const kmNum = (k, ms) => {
  const m = ms ? parseFloat(String(ms).replace(",", ".")) : 0;
  return +k + (isNaN(m) ? 0 : m) / 1000;
};
const iso = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function hash36(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++)
    h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function parseKmSegments(text) {
  const t = String(text || "");
  const toks = [
    ...t.matchAll(/Km\s*:?\s*(\d+)(?:\s*\+\s*([\d.,]+))?/gi),
  ].map((m) => ({ pos: m.index, km: kmNum(m[1], m[2]) }));
  const marks = [
    ...t.matchAll(/(?:QL|Ql|ql)\s*\.?\s*(\d+)|Quốc\s*lộ\s*(\d+)/g),
  ].map((m) => ({ pos: m.index, road: "QL." + (m[1] || m[2]) }));
  const segs = [];
  for (let i = 0; i + 1 < toks.length; i += 2) {
    const a = toks[i],
      b = toks[i + 1];
    let mk = null;
    marks.forEach((k) => {
      if (k.pos < a.pos) mk = k;
    });
    if (!mk) mk = marks.find((k) => k.pos > a.pos) || null;
    segs.push({
      road: mk ? mk.road : "",
      from: Math.min(a.km, b.km),
      to: Math.max(a.km, b.km),
    });
  }
  return segs;
}

function parseCompany(full) {
  const name = cs(full),
    short = name.replace(/\s*\(.*$/, "").trim(),
    segs = parseKmSegments(name);
  const ct = name.match(/Cao\s*t[oôốồổỗộ]c\s+(.+?)\s*\(/i);
  const ctName = ct ? "CT. " + cs(ct[1]) : "";
  if (ctName)
    segs.forEach((s) => {
      if (!s.road) s.road = ctName;
    });
  return { name, short, segs, ctName };
}

function parseDateTimeText(text) {
  const t = String(text || "");
  const d = t.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/);
  if (!d) return null;
  let y = +d[3];
  if (y < 100) y += 2000;
  const pre = t.slice(0, d.index);
  const tm = pre.match(/(\d{1,2})\s*(?:h+|giờ|g|:)\s*(\d{1,2})?/i);
  let H = 0,
    M = 0;
  if (tm) {
    H = +tm[1];
    M = tm[2] ? +tm[2] : 0;
    if (H > 23) H = 0;
    if (M > 59) M = 0;
  }
  const mo = +d[2],
    dd = +d[1];
  if (mo < 1 || mo > 12 || dd < 1 || dd > 31) return null;
  return {
    date: `${y}-${pad(mo)}-${pad(dd)}`,
    time: `${pad(H)}:${pad(M)}`,
    hasTime: !!tm,
  };
}

function parseKmText(text) {
  const m = String(text || "").match(
    /km\s*:?\s*(\d{1,4})\s*(?:\+\s*([\d.,]+))?/i,
  );
  if (!m) return null;
  let v = kmNum(m[1], m[2]);
  let km = Math.floor(v + 1e-9),
    mm = Math.round((v - km) * 1000);
  return { km, m: mm, plain: !m[2] };
}

/** Đọc 1 sheet theo mẫu báo cáo TNGT tháng. Trả về null nếu không đúng mẫu. */
function parseMonthlySheet(aoa, sheetName, defOffice, review, r0 = 0) {
  let hr = -1;
  for (let r = 0; r < Math.min(16, aoa.length); r++) {
    if (cs((aoa[r] || [])[0]) === "TT") {
      hr = r;
      break;
    }
  }
  if (hr < 0 || !/TNGT/i.test(cs((aoa[hr] || [])[1]))) return null;
  const warn = [];
  let office = defOffice || "";
  for (let r = 0; r < 7; r++)
    for (const c of aoa[r] || []) {
      const m = String(c || "").match(
        /Văn phòng quản lý đường bộ\s*III\s*\.?\s*([1-4])/i,
      );
      if (m) {
        office = "III." + m[1];
        r = 99;
        break;
      }
    }
  let start = null,
    end = null;
  for (let r = 0; r < 9; r++) {
    const m = String((aoa[r] || [])[0] || "").match(
      /từ\s*ngày\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4}).*?đến\s*ngày\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/i,
    );
    if (m) {
      start = new Date(+m[3], +m[2] - 1, +m[1]);
      end = new Date(+m[6], +m[5] - 1, +m[4]);
      break;
    }
  }
  if (!start || !end)
    warn.push("Không đọc được “Từ ngày … đến ngày …” ở đầu sheet.");
  else if ((end - start) / 864e5 > 35 || end <= start) {
    const e2 = new Date(start);
    e2.setMonth(e2.getMonth() + 1);
    warn.push(
      `Kỳ báo cáo ghi ${fmtD(start)} – ${fmtD(end)} (không hợp lệ), phần mềm hiểu là ${fmtD(start)} – ${fmtD(e2)}.`,
    );
    end = e2;
  }
  let ds = hr + 1;
  for (let r = hr; r < hr + 6; r++)
    if (cs((aoa[r] || [])[0]) === "(1)") {
      ds = r + 1;
      break;
    }
  const res = {
    sheet: sheetName,
    office,
    start: start ? iso(start) : "",
    end: end ? iso(end) : "",
    label: end
      ? `Tháng ${end.getMonth() + 1}/${end.getFullYear()}`
      : sheetName,
    incidents: [],
    companies: [],
    warnings: warn,
    tot: { D: 0, B: 0, deaths: 0, injured: 0 },
    file: {},
  };
  let sec = null,
    sub = "",
    comp = null,
    secTot = {};
  for (let r = ds; r < aoa.length; r++) {
    const row = aoa[r] || [],
      a = cs(row[0]),
      b = cs(row[1]),
      c = cs(row[2]);
    if (/^đoạn tuyến\s*(vp|bot)/i.test(b)) break;
    if (a === "A" || a === "B") {
      sec = a;
      secTot[a] = { D: cn(row[3]), H: cn(row[7]), I: cn(row[8]) };
      sub = "";
      comp = null;
      continue;
    }
    if (ROMAN_RE.test(a) && b && !c) {
      sub = b;
      comp = sec === "B" ? parseCompany(b) : null;
      if (comp) res.companies.push(comp);
      continue;
    }
    if (!b || !c || !sec) continue;
    const O = String(row[14] ?? "");
    const B0 = String(row[1] ?? "");
    // --- thời gian, lý trình ---
    const dtB = parseDateTimeText(B0),
      dtO = parseDateTimeText(O),
      dt = dtB || dtO;
    let dateEst = false,
      datetime;
    if (dt) {
      let tm = dt.time;
      if (!dt.hasTime && dtO && dtO.hasTime && dtO.date === dt.date)
        tm = dtO.time;
      datetime = `${dt.date}T${tm}`;
    } else {
      datetime = `${res.start || "2000-01-01"}T00:00`;
      dateEst = true;
      warn.push(
        `Dòng ${r + 1}: không đọc được ngày xảy ra – tạm lấy ngày đầu kỳ.`,
      );
    }
    const kmx = parseKmText(B0) || parseKmText(O);
    let km = kmx ? kmx.km : 0,
      m = kmx ? kmx.m : 0;
    if (!kmx) warn.push(`Dòng ${r + 1}: không đọc được lý trình.`);
    const side =
      (B0.match(/\(\s*(T|P|PT|TT|G)\s*\)/i) ||
        B0.match(/\+\s*\d+\s*\/?\s*(T|P)\b/i) ||
        [])[1] || "";
    // --- tuyến đường ---
    const rr = resolveReportRoute({
      office,
      sec,
      sub,
      comp,
      km,
      m,
      text: B0 + " " + O,
      province: c,
    });
    km = rr.km;
    m = rr.m;
    const excelRow = r0 + r + 1;
    const assignment = review?.assignments?.get(sheetName)?.get(excelRow);
    const incidentOffice = assignment?.office || office;
    if (assignment?.route) {
      rr.route = assignment.route;
      rr.warn = "";
      rr.exact = true;
    }
    const deaths = Math.round(cn(row[7])),
      injured = Math.round(cn(row[8]));
    const flags = [15, 16, 17, 18, 19].filter((i) => isX(row[i]));
    const shapes = [
      "Đường thẳng",
      "Đường cong nằm",
      "Đường cong đứng",
      "Cong nằm + cong đứng",
      "Đường đèo dốc",
    ];
    const veh = [];
    if (isX(row[23])) veh.push("Xe khách");
    if (isX(row[24])) veh.push("Xe tải");
    if (isX(row[25])) veh.push("Ô tô con");
    if (isX(row[26])) veh.push("Xe máy");
    const vt = (String(row[10] || "") + " " + O).toLowerCase();
    if (!veh.length) {
      if (/mô ?tô|xe máy|xe 2 bánh|xe đạp/.test(vt)) veh.push("Xe máy");
      if (/ô tô tải|xe tải|container|đầu kéo|sơ ?mi/.test(vt))
        veh.push("Xe tải");
      if (/xe khách|ô tô khách/.test(vt)) veh.push("Xe khách");
      if (/ô tô con|xe con|ôtô con/.test(vt)) veh.push("Ô tô con");
    }
    const assess = cs(row[27]);
    const police = cs(row[4]);
    let cause = "Công an đang điều tra";
    const at = (assess + " " + police).toLowerCase();
    if (/lỗi kỹ thuật|tự bốc cháy|phương tiện hỏng/.test(at))
      cause = "Do phương tiện";
    else if (/người điều khiển|tự gây|mất lái|nồng độ cồn/.test(at))
      cause = "Do người điều khiển";
    else if (/do đường|hạ tầng/.test(at)) cause = "Do đường";
    let lat = 0,
      lng = 0;
    const la = cn(row[28]),
      lo = cn(row[29]);
    if (la && lo) {
      let x = la,
        y = lo;
      while (Math.abs(x) > 90) x /= 10;
      while (Math.abs(y) > 180) y /= 10;
      if (la > 1000) x = la / 1e6;
      if (lo > 1000) y = lo / 1e6;
      lat = +x.toFixed(6);
      lng = +y.toFixed(6);
    }
    if (!lat) {
      const p = computeCoords(rr.route, km, m);
      if (p) {
        lat = +p[0].toFixed(6);
        lng = +p[1].toFixed(6);
      }
    }
    const mgmt = sec === "B" ? MG_B : MG_D;
    const inc = {
      id:
        "BC" +
        hash36(
          [incidentOffice, datetime, rr.route, km, m, deaths, injured, c].join(
            "|",
          ),
        ),
      datetime,
      route: rr.route,
      routeType: /^CT\./.test(rr.route) ? "Cao tốc" : "QL",
      km,
      m,
      lat,
      lng,
      level: suggestLevel(deaths, injured),
      deaths,
      injured,
      vehicles: [...new Set(veh)].join(", "),
      roadCondition: "",
      atgt: "",
      cause,
      office: incidentOffice,
      narrative: cs(O) || cs(B0),
      mgmt,
      project: sec === "B" && comp ? comp.short : "",
      company: sec === "B" && comp ? comp.name : "",
      ...assignment?.fields,
      side,
      shape: flags.map((i) => shapes[i - 15]).join(", "),
      dense: isX(row[20]) ? 1 : 0,
      night: isX(row[22]) ? 1 : isX(row[21]) ? 0 : "",
      roadDamage: cs(row[9]),
      vehicleDamage: cs(row[10]),
      police,
      assessment: assess,
      province: c,
      sectionName: sub,
      period: res.start,
      periodLabel: res.label,
      src: `bc|${office}|${res.start}`,
      dateEstimated: dateEst ? 1 : 0,
      kmUnknown: kmx ? 0 : 1,
      createdAt: new Date().toISOString(),
    };
    if (office) {
      review?.detect?.(sheetName, excelRow, rr.route, sub || rr.route,
        { iso: datetime }, { km, m }, office, {
          location: B0, narrative: O, province: c, vehicles: inc.vehicles,
          deaths, injured, cause, project: inc.project, kmUnknown: inc.kmUnknown,
        });
    }
    if (res.incidents.some((x) => x.id === inc.id))
      inc.id += "x" + res.incidents.length;
    if (rr.warn)
      warn.push(
        `Dòng ${r + 1} (${rr.route} Km${km}+${String(m).padStart(3, "0")}): ${rr.warn}`,
      );
    const reg = rr.exact
      ? regLookup(rr.route, incidentOffice, km + m / 1000)
      : null;
    if (
      reg &&
      reg.kmFrom != null &&
      km + m / 1000 >= Math.min(reg.kmFrom, reg.kmTo) &&
      km + m / 1000 <= Math.max(reg.kmFrom, reg.kmTo)
    ) {
      const rm = normMg(reg.mgmt);
      if (rm && rm !== inc.mgmt)
        warn.push(
          `Dòng ${r + 1}: ${rr.route} Km${km}+${String(m).padStart(3, "0")} báo cáo xếp vào “${mgmt}” nhưng danh mục tuyến ghi “${rm}”.`,
        );
    }
    res.incidents.push(inc);
  }
  res.tot.D = res.incidents.filter((i) => i.mgmt === MG_D).length;
  res.tot.B = res.incidents.filter((i) => i.mgmt === MG_B).length;
  res.tot.deaths = res.incidents.reduce((s, i) => s + i.deaths, 0);
  res.tot.injured = res.incidents.reduce((s, i) => s + i.injured, 0);
  res.file = { A: secTot.A || null, B: secTot.B || null };
  const chk = [];
  if (secTot.A)
    chk.push(["Đoạn Văn phòng quản lý (số vụ)", secTot.A.D, res.tot.D]);
  if (secTot.B)
    chk.push(["Đoạn BOT / DN dự án (số vụ)", secTot.B.D, res.tot.B]);
  if (secTot.A && secTot.B) {
    chk.push(["Số người chết", secTot.A.H + secTot.B.H, res.tot.deaths]);
    chk.push([
      "Số người bị thương",
      secTot.A.I + secTot.B.I,
      res.tot.injured,
    ]);
  }
  res.checks = chk.map(([n, f, p]) => ({
    name: n,
    file: f,
    parsed: p,
    ok: Math.abs(f - p) < 0.5,
  }));
  return res;
}
/** Xác định tuyến đường (tên theo danh mục tuyến) của một vụ trong báo cáo tháng */
function resolveReportRoute(x) {
  const { office, sec, sub, comp, text, province } = x;
  let km = x.km,
    m = x.m,
    kv = km + m / 1000,
    road = "",
    ct = "",
    prov = "";
  const sm = String(sub).match(/^\s*QL\s*\.?\s*(\d+)\s*:\s*(.+)$/i);
  if (sec === "A") {
    if (sm) {
      road = "QL." + sm[1];
      prov = titleVi(sm[2].trim());
    } else {
      const c = String(sub).match(
        /cao\s*t[oôốồổỗộ]c\s+(.+?)(?:\s+Km.*|\s+đoạn.*|\s*\(.*)?$/i,
      );
      if (c) ct = "CT. " + cs(c[1]);
    }
    const exactName = S.routeReg.find(
      (r) =>
        (!r.office || r.office === office) && norm(r.route) === norm(sub),
    );
    if (exactName) return { route: exactName.route, km, m, exact: true };
  } else if (comp) {
    if (comp.ctName) ct = comp.ctName;
    else {
      const sg = comp.segs.find(
        (s) => s.road && kv >= s.from - 0.2 && kv <= s.to + 0.2,
      );
      if (sg) road = sg.road;
      else {
        const rs = [
          ...new Set(comp.segs.map((s) => s.road).filter(Boolean)),
        ];
        if (rs.length === 1) road = rs[0];
      }
    }
  }
  if (!road && !ct && /cao\s*t[oôốồổỗộ]c/i.test(text)) {
    const c = String(text).match(
      /cao\s*t[oôốồổỗộ]c\s+([^,.;(]+?)(?:\s*,|\s*\.|\s+thuộc|\s+tại|$)/i,
    );
    if (c) ct = "CT. " + cs(c[1]);
  }
  if (!road && !ct) {
    const t = String(text).match(
      /(?<![A-Za-zÀ-ỹ])(?:QL|Ql|ql)\s*\.?\s*(\d+)|Quốc\s*lộ\s*(\d+)/,
    );
    if (t) road = "QL." + (t[1] || t[2]);
    else if (/cao\s*t[oôốồổỗộ]c/i.test(text)) {
      const c = String(text).match(
        /cao\s*t[oôốồổỗộ]c\s+([^,.;(]+?)(?:\s*,|\s*\.|\s+thuộc|\s+tại|$)/i,
      );
      if (c) ct = "CT. " + cs(c[1]);
    }
  }
  if (ct) {
    const ent = S.routeReg.filter(
      (r) =>
        (!r.office || r.office === office) && norm(r.route) === norm(ct),
    );
    if (ent.length) {
      const lo = Math.min(
        ...ent.map((r) => Math.min(r.kmFrom ?? 1e9, r.kmTo ?? 1e9)),
      );
      const sgf =
        comp && comp.segs.length
          ? Math.min(...comp.segs.map((s) => s.from))
          : null;
      if (lo > 1000 && kv < lo - 100 && sgf != null) {
        const off = lo - sgf;
        kv += off;
        km = Math.floor(kv + 1e-9);
        m = Math.round((kv - km) * 1000);
      }
      return { route: ent[0].route, km, m, exact: true };
    }
    return {
      route: ct,
      km,
      m,
      warn: "tuyến chưa có trong danh mục tuyến.",
    };
  }
  if (road) {
    if (prov) {
      const cand = S.routeReg.find(
        (r) =>
          (!r.office || r.office === office) &&
          norm(r.route) === norm(`${road} - ${prov}`),
      );
      if (cand) return { route: cand.route, km, m, exact: true };
    }
    const e = regLookup(road, office, kv);
    if (e && (!e.office || e.office === office))
      return { route: e.route, km, m, exact: true };
    if (comp && comp.segs.some((s) => s.road === road))
      return { route: road, km, m, exact: true };
    return {
      route: road,
      km,
      m,
      warn: "tuyến/lý trình chưa có trong danh mục tuyến của Văn phòng.",
    };
  }
  return {
    route: titleVi(sub || province || "Chưa xác định"),
    km,
    m,
    warn: "không xác định được tuyến đường.",
  };
}

export { parseMonthlySheet };
