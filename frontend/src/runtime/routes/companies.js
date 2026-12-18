import { MG_B, normMg } from "../core/constants.js";
import { renameRoute } from "./lookup.js";
import { norm } from "../core/format.js";
import { LS, S } from "../core/state.js";
import { saveReg } from "../core/persistence.js";

function applyCompanies(records = S.routeReg, persist = true) {
  /* Chỉ ghi chú tên doanh nghiệp dự án (từ báo cáo tháng) vào các đoạn BOT đã có trong số liệu tuyến; KHÔNG thêm đoạn tuyến mới và không đổi thông tin trong file số liệu tuyến */
  S.companies.forEach((cp) => {
    cp.segs.forEach((sg) => {
      const ents = records.filter(
        (r) =>
          r.office === cp.office &&
          normMg(r.mgmt) === MG_B &&
          (sg.road
            ? norm(renameRoute(r.road || r.route)) ===
                norm(renameRoute(sg.road)) ||
              norm(renameRoute(r.route)) === norm(renameRoute(sg.road)) ||
              norm(renameRoute(r.route)).startsWith(
                norm(renameRoute(sg.road)) + " ",
              )
            : false),
      );
      ents.forEach((r) => {
        if (r.kmFrom == null) return;
        let lo = Math.min(r.kmFrom, r.kmTo),
          hi = Math.max(r.kmFrom, r.kmTo),
          a = sg.from,
          b = sg.to;
        if (a < 100 && lo > 1000) {
          const off = lo - a;
          a += off;
          b += off;
        }
        if (Math.min(hi, b) - Math.max(lo, a) > 0.001) {
          r.company = cp.name;
          if (!r.project) r.project = cp.short;
        }
      });
    });
  });
  if (!persist) return;
  saveReg();
  LS.set("tngt_companies", S.companies);
}

function mergeCompanies(office, list) {
  list.forEach((c) => {
    const i = S.companies.findIndex(
      (x) => x.office === office && x.short === c.short,
    );
    if (i < 0) {
      S.companies.push({
        office,
        name: c.name,
        short: c.short,
        segs: c.segs,
        ctName: c.ctName,
      });
      return;
    }
    const o = S.companies[i],
      sk = (g) => [norm(g.road || ""), g.from, g.to].join("|"),
      have = new Set((o.segs || []).map(sk));
    o.segs = o.segs || [];
    (c.segs || []).forEach((g) => {
      if (!have.has(sk(g))) {
        o.segs.push(g);
        have.add(sk(g));
      }
    });
    if (!o.name) o.name = c.name;
    if (!o.ctName) o.ctName = c.ctName;
  });
}

export { applyCompanies, mergeCompanies };
