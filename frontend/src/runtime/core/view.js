import { useSyncExternalStore } from "react";

// Runtime calculations publish a new snapshot only when their data changes.
export function createView(initial = null) {
  let snapshot = initial;
  const listeners = new Set();
  const getSnapshot = () => snapshot;
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  return {
    getSnapshot,
    publish(next) {
      if (Object.is(snapshot, next)) return;
      snapshot = next;
      for (const listener of listeners) listener();
    },
    useValue() {
      return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    },
  };
}
