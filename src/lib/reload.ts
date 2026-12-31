const KEY = 'sutar-reloaded-at';

/** Reloads the page, but never twice within a minute, so a file that is really gone cannot cause a loop. */
export function reloadOnce(): void {
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return; // no storage: leave it to the visitor
  }
  window.location.reload();
}
