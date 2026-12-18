import { show } from "./navigation.js";
import { toast } from "./core/format.js";

// Actions shared by multiple pages or dialogs load their implementation on first use.
function defer(load, names) {
  return Object.fromEntries(
    names.map((name) => [
      name,
      async (...args) => {
        let module;
        try {
          module = await load();
        } catch (error) {
          toast("Không tải được chức năng. Vui lòng thử lại.");
          console.error(error);
          return;
        }
        return module[name](...args);
      },
    ]),
  );
}

// React controls import these actions directly without loading the feature at startup.
export const { clearDemo, wipeAll } = defer(
  () => import("./incidents/entry.js"),
  ["clearDemo", "wipeAll"],
);
export const { exportIncidentsXlsx } = defer(
  () => import("./incidents/export.js"),
  ["exportIncidentsXlsx"],
);
export const { downloadTemplate } = defer(
  () => import("./excel/workbook.js"),
  ["downloadTemplate"],
);
export const { backupJSON } = defer(() => import("./backup.js"), ["backupJSON"]);
export const { saveHandle, closeHandle } = defer(
  () => import("./incidents/blackspots.js"),
  ["saveHandle", "closeHandle"],
);

export const { closeRouteFix } = defer(() => import("./routes/fixes.js"), ["closeRouteFix"]);

export const { closeImportError } = defer(
  () => import("./excel/importIncidents.js"),
  ["closeImportError"],
);

export const { editIncident, delIncident } = defer(
  () => import("./incidents/entry.js"),
  ["editIncident", "delIncident"],
);

export { closeInc, showInc } from "./incidents/details.js";
export const { applyRouteAliasIdx, editImportError, saveImportError } = defer(
  () => import("./excel/importIncidents.js"),
  ["applyRouteAliasIdx", "editImportError", "saveImportError"],
);
// Preserve the existing programmatic navigation API for the host page.
export function installHandlers(signal) {
  const previous = window.show;
  window.show = show;
  signal.addEventListener(
    "abort",
    () => {
      if (window.show !== show) return;
      if (previous === undefined) delete window.show;
      else window.show = previous;
    },
    { once: true },
  );
}
