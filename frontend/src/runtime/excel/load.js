import { S, backendWriteQueue, connection, excelStore } from "../core/state.js";
import { completeMap, refreshIncidentCoords } from "./routeMapping.js";
import { IS_ADMIN } from "../core/access.js";
import { applyRegFromExcel } from "../routes/registry.js";
import { applyCompanies } from "../routes/companies.js";
import { populateFilters } from "../filters.js";
import { toast } from "../core/format.js";

let sheetsInitialized = false;

async function ensureExcelData(...scopes) {
  try {
    // Already loaded tabs can use the optimistic state while writes are pending.
    if (scopes.some(scope => !excelStore.has(scope))) await backendWriteQueue.catch(() => {});
    await Promise.all(scopes.map(scope => excelStore.load(scope)));
    if (excelStore.has("sheets") && !sheetsInitialized) {
      // Loading a tab must not persist inferred columns or replace incidents.
      const wasInitializing = connection.initializing;
      connection.initializing = true;
      try {
        let fixed = false;
        for (const sheet of S.routeSheets) {
          if (completeMap(sheet)) fixed = true;
        }
        if (fixed && IS_ADMIN) {
          applyRegFromExcel(true);
          applyCompanies();
          refreshIncidentCoords();
        }
        populateFilters();
        sheetsInitialized = true;
      } finally {
        connection.initializing = wasInitializing;
      }
    }
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  }
}

export { ensureExcelData };
