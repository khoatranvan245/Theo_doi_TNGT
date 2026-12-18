import { createView } from "../core/view.js";
import { S } from "../core/state.js";
import { incKind } from "./kind.js";

export const incidentDetailsView = createView();
export const incidentEditView = createView();

/* ---- chi tiết một vụ ---- */
function showInc(id) {
  const i = S.incidents.find((x) => x.id === id);
  if (!i) return;
  const k = incKind(i),
    gm = i.lat && i.lng ? `https://www.google.com/maps?q=${i.lat},${i.lng}` : "";
  incidentDetailsView.publish({ i, k, gm });
}

function closeInc() {
  incidentDetailsView.publish(null);
}

export { closeInc, showInc };
