import { gsGet, gsPost } from "./api.js";
import { LS, S, connection, excelStore, normalizeSettings, queueBackendWrite } from "./state.js";
import { IS_ADMIN } from "./access.js";

const sharedVersions = { settings: 0, handling: 0 };

function persistShared(changes) {
  const snapshot = structuredClone(changes);
  if (snapshot.settings) delete snapshot.settings.gsUrl;
  return queueBackendWrite(async () => {
    const data = {};
    for (const [key, value] of Object.entries(snapshot)) {
      data[key] = { version: sharedVersions[key], value };
    }
    const response = await gsPost({ action: "saveSharedState", data });
    Object.assign(sharedVersions, response.data);
  }, "Không lưu được dữ liệu dùng chung");
}

async function commitShared(changes) {
  try {
    await persistShared(changes);
    Object.assign(S, changes);
    return true;
  } catch {
    // The write queue displays the error. Keep the form open for retry.
    return false;
  }
}

function saveRouteSettings() {
  if (IS_ADMIN && connection.connected && !connection.initializing && !connection.importDepth) {
    return persistShared({ settings: S.settings });
  }
}

async function loadSharedState(state) {
  sharedVersions.settings = state.settings?.version ?? 0;
  sharedVersions.handling = state.handling?.version ?? 0;
  S.settings = normalizeSettings(state.settings?.value);
  S.handling = state.handling?.value ?? [];
  if (!IS_ADMIN) return;
  const legacy = {};
  if (!state.settings) {
    const old = LS.get("tngt_settings", null);
    if (old && typeof old === "object" && !Array.isArray(old)) {
      const settings = normalizeSettings(old);
      if (JSON.stringify(settings) !== JSON.stringify(normalizeSettings())) {
        legacy.settings = settings;
      }
    }
  }
  if (!state.handling) {
    const old = LS.get("tngt_handling", []);
    if (Array.isArray(old) && old.length) legacy.handling = old;
  }
  const names = [];
  if (legacy.settings) names.push("cài đặt");
  if (legacy.handling) names.push(legacy.handling.length + " hồ sơ xử lý");
  if (names.length && confirm("Máy chủ chưa có " + names.join(" và ") +
      ". Chuyển dữ liệu này từ trình duyệt lên máy chủ để dùng chung?")) {
    await persistShared(legacy);
    Object.assign(S, legacy);
  }
}

async function loadBackendData() {
  const { incidents, shared, overview } = await gsGet("bootstrap");
  if (!Array.isArray(incidents)) throw new Error("Danh sách vụ không hợp lệ");
  await excelStore.load("overview", overview);
  for (const incident of incidents) incident.demo = false;
  S.incidents = incidents;
  await loadSharedState(shared);
  connection.connected = true;
}

export { commitShared, loadBackendData, persistShared, saveRouteSettings };
