import { $, toast } from "./core/format.js";
import { DEFAULT_SETTINGS, S } from "./core/state.js";
import { CFG_KEYS } from "./core/constants.js";
import { commitShared } from "./core/shared.js";
import { renderAll } from "./navigation.js";

/* ============ CÀI ĐẶT ============ */
function syncInjuryLimit() {
  $("s-ptInjLimit").value = $("s-bdInjOnly").value || DEFAULT_SETTINGS.cfg.bdInjOnly;
}

function loadSettingsForm() {
  if (!$("s-bdInjOnly")) return;
  [
    "orgParent",
    "orgName",
    "docNo",
    "place",
    "signer",
    "signerName",
  ].forEach((k) => ($("s-" + k).value = S.settings[k] || ""));
  CFG_KEYS.forEach((k) => {
    const e = $("s-" + k);
    if (e) e.value = String(S.settings.cfg[k]);
  });
  syncInjuryLimit();
}

async function saveSettings() {
  const settings = structuredClone(S.settings);
  [
    "orgParent",
    "orgName",
    "docNo",
    "place",
    "signer",
    "signerName",
  ].forEach(
    (k) =>
      (settings[k] =
        $("s-" + k).value.trim() === "" && k !== "docNo"
          ? ""
          : $("s-" + k).value),
  );
  CFG_KEYS.forEach((k) => {
    const v = parseFloat($("s-" + k).value);
    settings.cfg[k] = isNaN(v) || v < 0 ? DEFAULT_SETTINGS.cfg[k] : v;
  });
  settings.cfg.segLen = settings.cfg.segLen === 0.5 ? 0.5 : 1;
  if (!(await commitShared({ settings }))) return;
  loadSettingsForm();
  renderAll();
  toast("Đã lưu cài đặt");
}

async function resetCfg() {
  if (!confirm("Khôi phục toàn bộ tiêu chí phân loại về mặc định?"))
    return;
  const settings = { ...S.settings, cfg: { ...DEFAULT_SETTINGS.cfg } };
  if (!(await commitShared({ settings }))) return;
  loadSettingsForm();
  renderAll();
  toast("Đã khôi phục tiêu chí mặc định");
}

export { loadSettingsForm, resetCfg, saveSettings, syncInjuryLimit };
