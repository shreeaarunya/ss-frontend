/** Runs `job` when the browser has nothing better to do. */
const idle = (job: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(job, { timeout: 4000 }) : setTimeout(job, 1200));

/**
 * Fetches the other pages one by one after the first one is up, so they open at once. Not on a very
 * slow connection, or when the visitor asked the browser to save data.
 */
export function preloadPages(loaders: (() => Promise<unknown>)[]) {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData || /2g/.test(c?.effectiveType ?? '')) return;
  const next = (i: number) => {
    if (i >= loaders.length) return;
    // A page that cannot be fetched now is fetched again when it is opened.
    idle(() => void loaders[i]().catch(() => undefined).then(() => next(i + 1)));
  };
  next(0);
}
