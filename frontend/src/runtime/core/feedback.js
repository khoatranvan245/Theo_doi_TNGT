import { createView } from "./view.js";
export const feedback = {
  editMsg: createView(),
  entryMsg: createView(),
  routeMsg: createView(),
  monthlyMsg: createView(),
  impIncMsg: createView(),
};
export function notifyUser(id, text, tone = "text-slate-500") {
  feedback[id].publish({ text, tone });
}
export const importReviewView = createView();
export const importErrorView = createView();
export const routeFixFormView = createView();
