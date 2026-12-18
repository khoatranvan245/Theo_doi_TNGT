import { LEVELS } from "../core/constants.js";

/* ---- Phân loại từng vụ theo Điều 14, Điều 15 Thông tư 41/2024/TT-BGTVT ---- */
const incKind = (i) =>
  i.deaths > 0
    ? "TNGT có người chết"
    : i.injured > 0
      ? "TNGT chỉ có người bị thương"
      : "Va chạm";
const KIND_COLOR = {
  "TNGT có người chết": "#b91c1c",
  "TNGT chỉ có người bị thương": "#ea580c",
  "Va chạm": "#64748b",
};
const CLASS_COLOR = {
  bd: "#dc2626",
  pt: "#f97316",
  none: "#16a34a",
  excl: "#64748b",
  old: "#94a3b8",
  unk: "#94a3b8",
};

function suggestLevel(d, i) {
  return d >= 6
    ? LEVELS[3]
    : d >= 3
      ? LEVELS[2]
      : d >= 1 || i >= 3
        ? LEVELS[1]
        : LEVELS[0];
}

export { CLASS_COLOR, KIND_COLOR, incKind, suggestLevel };
