import { LS, S } from "../core/state.js";
export function dismissWipeBanner() {
  LS.set("tngt_wipe_prompt", "20261117");
}
export function shouldPromptCleanup() {
  return (
    LS.get("tngt_wipe_prompt", "") !== "20261117" &&
    (S.incidents.some((i) => !i.demo) || S.reports.length > 0 || S.handling.length > 0)
  );
}
