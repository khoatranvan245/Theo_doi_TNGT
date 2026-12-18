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

export const routeSync = createView({ pending: 0 });
let resume;
function warnOnExit(event) {
  event.preventDefault();
  event.returnValue = "";
}

// Keep the failed write at the head of the queue. Later snapshots depend
// on its revision and must never be sent ahead of it.
export function trackRouteWrite(write) {
  const state = routeSync.getSnapshot();
  if (!state.pending) globalThis.addEventListener?.("beforeunload", warnOnExit);
  routeSync.publish({ ...state, pending: state.pending + 1 });
  return async () => {
    for (;;) {
      try {
        await write();
        const pending = routeSync.getSnapshot().pending - 1;
        routeSync.publish({ pending });
        if (!pending) globalThis.removeEventListener?.("beforeunload", warnOnExit);
        return;
      } catch (error) {
        await new Promise(resolve => {
          resume = resolve;
          routeSync.publish({ pending: routeSync.getSnapshot().pending,
            error: error.message, conflict: error.status === 409 });
        });
      }
    }
  };
}

export function retryRouteWrite() {
  if (!resume) return;
  routeSync.publish({ pending: routeSync.getSnapshot().pending });
  resume();
  resume = undefined;
}
