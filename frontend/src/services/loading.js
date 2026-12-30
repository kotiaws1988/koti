// Counts the actions in progress, so one loader can serve every screen
let state = { busy: false, saving: false };
let loads = 0;
let saves = 0;
const listeners = new Set();

function publish() {
  const next = { busy: loads + saves > 0, saving: saves > 0 };
  if (next.busy === state.busy && next.saving === state.saving) return;
  state = next;
  listeners.forEach(listener => listener());
}

export const subscribeLoading = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const loadingState = () => state;

/** Shows the loader until the promise settles. Saving also blocks clicks, to prevent double submits. */
export function track(promise, saving = false) {
  if (saving) saves += 1; else loads += 1;
  publish();
  return promise.finally(() => {
    if (saving) saves -= 1; else loads -= 1;
    publish();
  });
}
