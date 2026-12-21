import { gmapsRoute, gmapsView, mapObj, renderMap } from "../runtime/map.js";

export default function MapPage() {
  return (
    <section id="tab-map" className="tab">
      <div className="card">
        <div className="flex flex-wrap items-center gap-3 mb-2 text-sm">
          <label className="flex items-center gap-1">
            <input type="checkbox" id="mRoutes" defaultChecked /> Hiện tuyến đường
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" id="mImported" defaultChecked /> Tuyến từ file Excel (cam = BOT,
            xanh lục = trực tiếp)
          </label>
          <label className="flex items-center gap-1">
            <input type="checkbox" id="mGreen" defaultChecked /> Vụ thông thường
          </label>
          <span className="ml-auto flex gap-2 items-center">
            <span className="inline-flex items-center gap-1">
              <i
                className="w-3 h-3 rounded-full inline-block"
                style={{ background: "#dc2626" }}
              ></i>
              Điểm hay xảy ra TNGT
            </span>{" "}
            <span className="inline-flex items-center gap-1">
              <i
                className="w-3 h-3 rounded-full inline-block"
                style={{ background: "#f97316" }}
              ></i>
              Tiềm ẩn
            </span>{" "}
            <span className="inline-flex items-center gap-1">
              <i
                className="w-3 h-3 rounded-full inline-block"
                style={{ background: "#16a34a" }}
              ></i>
              Thông thường
            </span>
          </span>
        </div>
        <div className="flex flex-wrap gap-2 mb-2">
          <button className="btn" onClick={() => gmapsView()}>
            Mở khu vực đang xem trong Google Maps
          </button>
          <button className="btn gray" onClick={() => gmapsRoute()}>
            Chỉ đường theo tuyến đang lọc (Google Maps)
          </button>
        </div>
        <div id="map" />
        <p className="text-xs text-slate-500 mt-2">
          Lớp nền: OpenStreetMap, Google Maps (đường / vệ tinh / địa hình) – chọn ở góc phải bản đồ.
          Tuyến sơ họa dựng sẵn mang tính tham khảo; số liệu tuyến chính xác lấy từ file Excel ở tab
          “Tuyến đường (Excel)”. Bấm vào điểm tai nạn rồi chọn “Xem chi tiết vụ” để mở hồ sơ,
          hoặc chọn Google Maps hay Street View để xem vị trí.
        </p>
      </div>
    </section>
  );
}

export function render() {
  renderMap();
  mapObj.invalidateSize();
}
