import { IS_ADMIN, configureAccess } from "./core/access.js";
import { configureNavigation, renderAll } from "./navigation.js";

import { assets } from "./core/libraries.js";
import { loadBackendData } from "./core/shared.js";
import { LS, connection } from "./core/state.js";
import { preloadReports, preloadRoutes } from "../data/preload.js";
import { installHandlers } from "./handlers.js";

async function preloadData(signal) {
  if (!IS_ADMIN || (!preloadRoutes.length && !preloadReports.length)) return;
  const { PRELOAD_VER, REPORTS_VER, loadPreload } = await import("./excel/importRoutes.js");
  const { ensureExcelData } = await import("./excel/load.js");
  if (
    LS.get("tngt_preload_ver", "") !== PRELOAD_VER &&
    LS.get("tngt_preload_ver", "") !== "cleared" &&
    preloadRoutes.length &&
    (await ensureExcelData("sheets"))
  ) {
    if (signal.aborted) return;
    loadPreload();
  }
  if (LS.get("tngt_reports_ver", "") !== REPORTS_VER) {
    try {
      if (preloadReports.length && (await ensureExcelData("sheets", "reports"))) {
        const { importMonthlySheets } = await import("./reports/monthly.js");
        if (signal.aborted) return;
        structuredClone(preloadReports).forEach((p) =>
          importMonthlySheets(p.sheets, p.file, "", true),
        );
        LS.set("tngt_reports_ver", REPORTS_VER);
      }
    } catch (e) {
      console.error(e);
    }
  }
}

export async function startRuntime(user, signal, navigate) {
  connection.initializing = true;
  connection.connected = false;
  configureAccess(user);
  configureNavigation(user.role, navigate, signal);
  installHandlers(signal);

  signal.addEventListener("abort", () => assets.dispose(), { once: true });
  await loadBackendData();
  if (signal.aborted) return;
  await preloadData(signal);
  if (signal.aborted) return;
  renderAll();
  connection.initializing = false;
}
