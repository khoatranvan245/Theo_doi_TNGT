import { norm } from "./format.js";

const LEVELS = [
  "Ít nghiêm trọng",
  "Nghiêm trọng",
  "Rất nghiêm trọng",
  "Đặc biệt nghiêm trọng",
];
const CAUSES = [
  "Chạy quá tốc độ",
  "Lấn làn / đi sai phần đường",
  "Không chú ý quan sát",
  "Mệt mỏi / ngủ gật",
  "Vi phạm nồng độ cồn",
  "Thời tiết / tầm nhìn hạn chế",
  "Hạ tầng (mặt đường, báo hiệu)",
  "Phương tiện hỏng kỹ thuật",
  "Do người điều khiển",
  "Do phương tiện",
  "Do đường",
  "Công an đang điều tra",
  "Khác",
];
const VEHICLES = [
  "Xe máy",
  "Ô tô con",
  "Xe khách",
  "Xe tải",
  "Xe container / đầu kéo",
  "Xe thô sơ",
  "Người đi bộ",
  "Khác",
];
const OFFICES = ["III.1", "III.2", "III.3", "III.4"];
const BD_LABEL = "Điểm hay xảy ra TNGT",
  PT_LABEL = "Điểm tiềm ẩn";
const MG_D = "Quản lý trực tiếp",
  MG_B = "BOT / Nhà đầu tư / DN dự án",
  MG_U = "Chưa phân loại";
const normMg = (v) => {
  const t = norm(v);
  if (!t) return "";
  if (/bot|dau tu|doanh nghiep|du an|ppp|nha dau/.test(t)) return MG_B;
  if (/truc tiep|khu|tong cuc|cuc/.test(t)) return MG_D;
  return "";
};
const LV_COLOR = {
  "Ít nghiêm trọng": "#16a34a",
  "Nghiêm trọng": "#ca8a04",
  "Rất nghiêm trọng": "#ea580c",
  "Đặc biệt nghiêm trọng": "#b91c1c",
};
const ALERT_COLOR = {
  "Rất cao": "#b91c1c",
  Cao: "#ea580c",
  "Trung bình": "#ca8a04",
};

/* ============ NHÓM QUẢN LÝ TUYẾN: Nhóm A (VP QLĐB trực tiếp) – Nhóm B (BOT / DNDA) ============ */
const GRP_LABEL = {
  A: "Nhóm A – Các đoạn tuyến do Văn phòng QLĐB (III.1, III.2, III.3, III.4) trực tiếp quản lý",
  B: "Nhóm B – Các đoạn tuyến do Nhà đầu tư BOT / Doanh nghiệp dự án (DNDA) quản lý",
  U: "Chưa phân loại",
};
const GRP_SHORT = {
  A: "Nhóm A – VP QLĐB trực tiếp",
  B: "Nhóm B – BOT / DNDA",
  U: "Chưa phân loại",
};
const GRP_COLOR = { A: "#15803d", B: "#c2410c", U: "#64748b" };
const CFG_KEYS = [
  "segLen",
  "months",
  "bdDeathCases",
  "bdTotal",
  "bdTotalDeath",
  "bdInjOnly",
  "ptCollision",
  "ptDeath",
  "ptInjMin",
  "ptInfra",
  "excludeNonInfra",
];
const FIELDS = [
  ["datetime", "Ngày giờ"],
  ["route", "Tuyến đường"],
  ["routeType", "Loại đường"],
  ["km", "Km"],
  ["m", "m"],
  ["lat", "Vĩ độ"],
  ["lng", "Kinh độ"],
  ["level", "Mức độ"],
  ["deaths", "Số người chết"],
  ["injured", "Số người bị thương"],
  ["vehicles", "Loại phương tiện"],
  ["roadCondition", "Hiện trạng mặt đường"],
  ["atgt", "Hệ thống ATGT"],
  ["cause", "Nguyên nhân"],
  ["office", "Văn phòng QLĐB"],
  ["mgmt", "Hình thức quản lý tuyến"],
  ["project", "Dự án / Nhà đầu tư"],
  ["infraCause", "Nguyên nhân do kết cấu hạ tầng (Có/Không)"],
  ["narrative", "Diễn biến"],
];

const MAP_LABEL = {
  name: "Tên tuyến",
  desc: "Tên đoạn",
  unit: "Đơn vị nhập liệu",
  kmStart: "Lý trình đầu",
  kmEnd: "Lý trình cuối",
  lng: "Kinh độ",
  lat: "Vĩ độ",
  len: "Chiều dài",
  rtype: "Loại đường",
  office: "Văn phòng",
  mgmt: "Hình thức quản lý",
  project: "Dự án",
};
const RR_LABEL = Object.assign({}, MAP_LABEL, {
  km: "Lý trình (điểm)",
  lngEnd: "Kinh độ cuối",
  latEnd: "Vĩ độ cuối",
});

export {
  ALERT_COLOR,
  BD_LABEL,
  CAUSES,
  CFG_KEYS,
  FIELDS,
  GRP_COLOR,
  GRP_LABEL,
  GRP_SHORT,
  LEVELS,
  LV_COLOR,
  MAP_LABEL,
  MG_B,
  MG_D,
  MG_U,
  OFFICES,
  PT_LABEL,
  RR_LABEL,
  VEHICLES,
  normMg,
};
