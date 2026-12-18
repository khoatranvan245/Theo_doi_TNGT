import { ROUTES, pointAtKm } from "../routes/geometry.js";
import { CAUSES, MG_B, MG_D, OFFICES, VEHICLES } from "../core/constants.js";
import { pad, uid } from "../core/format.js";
import { suggestLevel } from "./kind.js";

/* ============ DỮ LIỆU MẪU ============ */
function seedDemo() {
  let a = 20261107;
  const rnd = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const now = Date.now(),
    DAY = 864e5,
    list = [];
  const mk = (r, frac, daysAgo, deaths, injured, extra = {}) => {
    const kv = r.s + frac * (r.e - r.s),
      km = Math.floor(kv),
      m = Math.round((kv - km) * 1000),
      ll = pointAtKm(r, kv);
    const d = new Date(now - daysAgo * DAY);
    d.setHours(Math.floor(rnd() * 24), Math.floor(rnd() * 60));
    const veh = [VEHICLES[Math.floor(rnd() * 5)]];
    if (rnd() > 0.5) veh.push(VEHICLES[Math.floor(rnd() * 5)]);
    list.push(
      Object.assign(
        {
          id: uid(),
          demo: true,
          datetime: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
          route: r.code,
          routeType: r.type,
          km,
          m,
          lat: +(ll[0] + (rnd() - 0.5) * 0.002).toFixed(6),
          lng: +(ll[1] + (rnd() - 0.5) * 0.002).toFixed(6),
          level: suggestLevel(deaths, injured),
          deaths,
          injured,
          vehicles: [...new Set(veh)].join(", "),
          roadCondition: rnd() > 0.8 ? "Hư hỏng" : "Tốt",
          atgt:
            rnd() > 0.7
              ? ["Thiếu biển báo", "Thiếu vạch sơn", "Thiếu hộ lan"][
                  Math.floor(rnd() * 3)
                ]
              : "Đầy đủ",
          cause: CAUSES[Math.floor(rnd() * CAUSES.length)],
          office: OFFICES[Math.floor(rnd() * 4)],
          narrative: "",
          mgmt: r.type === "Cao tốc" ? MG_B : MG_D,
          project: r.type === "Cao tốc" ? "Dự án " + r.code : "",
        },
        extra,
      ),
    );
  };
  [
    [0, 0.22],
    [1, 0.35],
    [2, 0.5],
    [3, 0.4],
    [5, 0.3],
    [7, 0.6],
  ].forEach(([ri, fr]) => {
    const r = ROUTES[ri];
    const n = 3 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++)
      mk(
        r,
        fr + rnd() * 0.004,
        20 + rnd() * 320,
        i === 0 ? 1 + Math.floor(rnd() * 2) : Math.floor(rnd() * 2),
        1 + Math.floor(rnd() * 3),
      );
  });
  const r0 = ROUTES[0];
  for (let i = 0; i < 3; i++)
    mk(
      r0,
      0.6 + rnd() * 0.002,
      2 + rnd() * 22,
      i === 1 ? 1 : 0,
      1 + Math.floor(rnd() * 2),
      {
        roadCondition: "Hư hỏng",
        atgt: "Thiếu vạch sơn",
        cause: "Hạ tầng (mặt đường, báo hiệu)",
      },
    );
  for (let i = 0; i < 26; i++) {
    const r = ROUTES[Math.floor(rnd() * ROUTES.length)];
    mk(
      r,
      rnd(),
      rnd() * 640,
      rnd() > 0.75 ? 1 : 0,
      Math.floor(rnd() * 4),
    );
  }
  for (let i = 0; i < 14; i++) {
    const r = ROUTES[Math.floor(rnd() * 3)];
    mk(
      r,
      rnd(),
      380 + rnd() * 300,
      rnd() > 0.8 ? 1 : 0,
      Math.floor(rnd() * 3),
    );
  }
  return list;
}

export { seedDemo };
