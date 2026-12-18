import { groupOf, mgText, routeInfo } from "../routes/lookup.js";
import { kmVal } from "../core/format.js";
import { pct } from "./periods.js";

const SUGGEST = [
  [
    (i) => i.atgt === "Thiếu biển báo",
    "Bổ sung biển báo nguy hiểm/cảnh báo, biển hạn chế tốc độ",
  ],
  [
    (i) => i.atgt === "Thiếu vạch sơn",
    "Sơn lại vạch kẻ đường, bổ sung cọc tiêu/đinh phản quang",
  ],
  [(i) => i.atgt === "Thiếu hộ lan", "Bổ sung hộ lan, tường phòng hộ"],
  [
    (i) => /chiếu sáng|giảm tốc/.test(i.atgt || ""),
    "Bổ sung gờ giảm tốc, chiếu sáng",
  ],
  [
    (i) => i.roadCondition === "Hư hỏng",
    "Xử lý mặt đường: vá ổ gà, sửa chữa, thảm tăng cường",
  ],
  [
    (i) => /tốc độ/.test(i.cause || ""),
    "Lắp gờ giảm tốc, biển hạn chế tốc độ, tăng cường giám sát tốc độ",
  ],
  [
    (i) => /Lấn làn/.test(i.cause || ""),
    "Kẻ vạch phân làn đôi, đặt dải phân cách/cọc phân làn",
  ],
  [
    (i) => /tầm nhìn|Thời tiết/.test(i.cause || ""),
    "Bổ sung gương cầu lồi, tiêu phản quang, đèn cảnh báo, phát quang tầm nhìn",
  ],
  [
    (i) => /Mệt mỏi/.test(i.cause || ""),
    "Bố trí biển cảnh báo mệt mỏi, vạch gờ rung, điểm dừng nghỉ",
  ],
  [
    (i) => /Hạ tầng/.test(i.cause || ""),
    "Rà soát, khảo sát hiện trường đoạn tuyến để xử lý hạ tầng",
  ],
];

function suggestions(items) {
  const s = new Set();
  SUGGEST.forEach(([f, t]) => {
    if (items.some(f)) s.add(t);
  });
  if (!s.size)
    s.add(
      "Tăng cường tuần tra, kiểm tra hiện trường và biển báo tại đoạn tuyến",
    );
  return [...s];
}
/** Cảnh báo tăng đột biến: 30 ngày gần nhất so với 30 ngày liền trước, theo từng đoạn 1 km */
function spikeAlerts(list, now, duration) {
  const c0 = now - duration,
    p0 = c0 - duration,
    seg = {};
  list.forEach((i) => {
    const t = new Date(i.datetime).getTime();
    if (t < p0 || t > now) return;
    const rn = routeInfo(i).route,
      key = rn + "|" + Math.floor(kmVal(i));
    const o = (seg[key] = seg[key] || {
      route: rn,
      km: Math.floor(kmVal(i)),
      cur: [],
      prev: [],
    });
    (t >= c0 ? o.cur : o.prev).push(i);
  });
  return Object.values(seg)
    .filter((o) => o.cur.length >= 2 && o.cur.length > o.prev.length)
    .map((o) => {
      const deaths = o.cur.reduce((s, i) => s + i.deaths, 0),
        injured = o.cur.reduce((s, i) => s + i.injured, 0);
      return {
        route: o.route,
        from: o.km,
        to: o.km + 1,
        cur: o.cur.length,
        prev: o.prev.length,
        pct: pct(o.cur.length, o.prev.length),
        deaths,
        injured,
        level:
          o.cur.length >= 4 || deaths >= 2
            ? "Rất cao"
            : o.cur.length >= 3 || deaths >= 1
              ? "Cao"
              : "Trung bình",
        sug: suggestions(o.cur),
        office: o.cur[0].office,
        mg: mgText(o.cur[0]),
        grp: groupOf(o.cur[0]),
      };
    })
    .sort((a, b) => b.cur - a.cur || b.deaths - a.deaths);
}

export { spikeAlerts, suggestions };
