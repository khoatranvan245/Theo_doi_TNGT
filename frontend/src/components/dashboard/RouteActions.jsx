import {
  editRouteDash,
  delRouteDash,
  editRoadDash,
  delRoadDash,
} from "../../runtime/routes/summaryActions.js";
import { IS_ADMIN } from "../../runtime/core/access.js";

export function RouteActions({ item, roads }) {
  if (!IS_ADMIN) return null;
  return (
    <span className="whitespace-nowrap ml-2" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        title="Sửa tên tuyến"
        className="font-bold text-blue-700 text-xs"
        onClick={() => (roads ? editRoadDash(item) : editRouteDash(item))}
      >
        Sửa
      </button>
      <button
        type="button"
        title="Xóa tuyến"
        className="font-bold text-red-700 text-xs ml-1"
        onClick={() => (roads ? delRoadDash(item, roads) : delRouteDash(item))}
      >
        Xóa
      </button>
    </span>
  );
}
