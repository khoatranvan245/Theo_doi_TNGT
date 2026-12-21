import { $, esc, fmtDT, fmtKm, fmtKmV } from "./core/format.js";
import { ROUTES, findRoute } from "./routes/geometry.js";
import { importedLines } from "./excel/coordinates.js";
import { BD_LABEL } from "./core/constants.js";
import { F, currentSpots, filtered } from "./analytics/filters.js";
import { showInc } from "./incidents/details.js";

/* ============ BẢN ĐỒ ============ */
let mapObj,
  layers = { routes: null, imp: null, inc: null };

function initMap() {
  const osm = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    { maxZoom: 19, attribution: "© OpenStreetMap" },
  );
  const g = (l, n) =>
    L.tileLayer(
      `https://mt{s}.google.com/vt/lyrs=${l}&x={x}&y={y}&z={z}`,
      { subdomains: "0123", maxZoom: 20, attribution: "© Google Maps" },
    );
  const gRoad = g("m");
  mapObj = L.map("map", {
    center: [14.6, 108.4],
    zoom: 7,
    layers: [gRoad],
  });
  L.control
    .layers({
      "Google Maps – Đường": gRoad,
      "Google Maps – Vệ tinh lai": g("y"),
      "Google Maps – Địa hình": g("p"),
      OpenStreetMap: osm,
    })
    .addTo(mapObj);
  layers.routes = L.layerGroup().addTo(mapObj);
  layers.imp = L.layerGroup().addTo(mapObj);
  layers.inc = L.layerGroup().addTo(mapObj);
  ["mRoutes", "mImported", "mGreen"].forEach((id) =>
    $(id).addEventListener("change", renderMap),
  );
}
const gm = (la, lo) => `https://www.google.com/maps?q=${la},${lo}`;
const sv = (la, lo) =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${la},${lo}`;

function incidentPopup(i, type, color) {
  const popup = document.createElement("div");
  function add(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    popup.append(element);
    return element;
  }
  add("b", `${i.route} ${fmtKm(i.km, i.m)}`);
  if (type) add("span", type, "badge ml-1").style.background = color;
  add("div", "Thời gian: " + fmtDT(i.datetime));
  add("div", "Mức độ: " + (i.level || "—"));
  add("b", `Chết ${i.deaths} – Bị thương ${i.injured}`);
  add("div", "Phương tiện: " + (i.vehicles || "—"));
  add("div", "Văn phòng: " + (i.office || "—"));
  const maps = add("a", "Mở Google Maps");
  maps.href = gm(i.lat, i.lng);
  popup.append(" · ");
  const street = add("a", "Street View");
  street.href = sv(i.lat, i.lng);
  maps.target = street.target = "_blank";
  const details = add("button", "Xem chi tiết vụ", "btn mt-2 w-full");
  details.type = "button";
  details.setAttribute("aria-haspopup", "dialog");
  details.addEventListener("click", () => showInc(i.id));
  return popup;
}

function renderMap() {
  if (!mapObj) initMap();
  layers.routes.clearLayers();
  layers.imp.clearLayers();
  layers.inc.clearLayers();
  if ($("mRoutes").checked)
    ROUTES.forEach((r) => {
      L.polyline(r.pts, {
        color: r.type === "Cao tốc" ? "#7c3aed" : "#2563eb",
        weight: 3,
        opacity: 0.75,
        dashArray: "6 4",
      })
        .bindPopup(
          `<b>${esc(r.code)}</b><br>Tuyến sơ họa (tham khảo)<br><a target="_blank" href="https://www.google.com/maps/dir/?api=1&origin=${r.pts[0]}&destination=${r.pts[r.pts.length - 1]}&travelmode=driving">Chỉ đường trên Google Maps</a>`,
        )
        .addTo(layers.routes);
    });
  const impB = [];
  if ($("mImported").checked)
    importedLines().forEach((l) => {
      const g = L.layerGroup();
      l.segs.forEach((s) => {
        L.polyline(s.p, {
          color: s.bot ? "#ea580c" : "#0f766e",
          weight: 4,
          opacity: 0.9,
        })
          .bindPopup(
            `<b>${esc(l.name)}</b><br>${esc(s.label || "")}<br>${s.k1 != null ? fmtKmV(s.k1) : ""}${s.k2 != null ? " – " + fmtKmV(s.k2) : ""}<br><span style="color:${s.bot ? "#ea580c" : "#0f766e"}">${s.bot ? "Đoạn BOT / nhà đầu tư" : "Đoạn quản lý trực tiếp"}</span><br><a target="_blank" href="${gm(s.p[0][0], s.p[0][1])}">Mở Google Maps</a>`,
          )
          .addTo(g);
        impB.push(...s.p);
      });
      if (!l.segs.length && l.pts.length > 1) {
        L.polyline(
          l.pts.map((p) => [p.lat, p.lng]),
          { color: "#0f766e", weight: 4, opacity: 0.9 },
        )
          .bindPopup(`<b>${esc(l.name)}</b> (từ file Excel)`)
          .addTo(g);
        l.pts.forEach((p) => impB.push([p.lat, p.lng]));
      }
      g.addTo(layers.imp);
    });
  const tm = typeMap(),
    pts = [];
  filtered().forEach((i) => {
    if (!i.lat || !i.lng) return;
    const t = tm[i.id];
    if (!t && !$("mGreen").checked) return;
    const color =
      t === BD_LABEL
        ? "#dc2626"
        : t === "Điểm tiềm ẩn"
          ? "#f97316"
          : "#16a34a";
    L.circleMarker([i.lat, i.lng], {
      radius: t ? 9 : 7,
      color: "#fff",
      weight: 2,
      fillColor: color,
      fillOpacity: 0.95,
    })
      .addTo(layers.inc)
      .bindPopup(() => incidentPopup(i, t, color));
    pts.push([i.lat, i.lng]);
  });
  if (pts.length)
    mapObj.fitBounds(pts, { padding: [30, 30], maxZoom: 11 });
  else if (impB.length) mapObj.fitBounds(impB, { padding: [30, 30] });
}

function gmapsView() {
  const c = mapObj.getCenter();
  window.open(
    `https://www.google.com/maps/@${c.lat},${c.lng},${mapObj.getZoom()}z`,
    "_blank",
  );
}

function gmapsRoute() {
  const r = F.route ? findRoute(F.route) : null;
  const L0 = r || ROUTES[0];
  const a = L0.pts[0],
    b = L0.pts[L0.pts.length - 1];
  window.open(
    `https://www.google.com/maps/dir/?api=1&origin=${a[0]},${a[1]}&destination=${b[0]},${b[1]}&travelmode=driving`,
    "_blank",
  );
}

function typeMap() {
  const m = {};
  currentSpots().forEach((b) => b.ids.forEach((id) => (m[id] = b.type)));
  return m;
}

export { gmapsRoute, gmapsView, mapObj, renderMap };
