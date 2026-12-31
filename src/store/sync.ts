// Connects the store to the backend when VITE_API_URL is set.
//
// Visitors: the website loads its content from the server (and keeps a copy for the next visit).
// Admin: after sign-in the panel loads everything, runs the same actions as the preview, and sends
// what changed in batches; every 30 seconds (and when the tab comes back into focus) it fetches
// what changed on the server, such as new enquiries from the website.
import { create } from 'zustand';
import type { MediaItem, Notice } from '@/types';
import { adminToken, api, ApiError } from '@/lib/api';
import { registerMedia } from '@/lib/media';
import { createInitialData, useDB, type DBData } from './db';
import { useFeatures, type Features } from './features';

export const COLLECTIONS = [
  'priceItems', 'coupons', 'packages', 'projects', 'testimonials', 'faqs', 'promotions', 'media',
  'leads', 'quotes', 'jobs', 'amc', 'tickets', 'invoices', 'notices', 'testReports', 'referrals',
] as const;
export type Collection = (typeof COLLECTIONS)[number];
const DOCS = ['settings', 'estimator', 'areas', 'site'] as const;
type DocKey = (typeof DOCS)[number];
type Rec = Record<string, unknown>;
export type Records = Partial<Record<Collection, object[]>> & Partial<Pick<DBData, DocKey>>;

const keyOf = (c: Collection, x: Rec) => String(c === 'coupons' ? x.code : x.id);

interface SyncState {
  /** saving: changes are on their way; error: the last save failed and will be retried. */
  status: 'idle' | 'saving' | 'error';
  error?: string;
  /** The admin data is loaded. */
  ready: boolean;
  /** Signed in, but the database has nothing in it yet: the panel offers to set it up. */
  empty: boolean;
}

export const useSync = create<SyncState>(() => ({ status: 'idle', ready: false, empty: false }));

// ---- writing server data into the store --------------------------------------------------------

let applying = false;
let adminLoaded = false;

/** Puts records from the server into the store without sending them back. */
export function mergeRecords(part: Records, opts: { replace?: boolean; skip?: (c: Collection, key: string) => boolean } = {}) {
  applying = true;
  try {
    useDB.setState((s) => {
      const next: Rec = {};
      for (const c of COLLECTIONS) {
        const incoming = part[c] as Rec[] | undefined;
        if (!incoming) continue;
        if (opts.replace) {
          next[c] = incoming;
          continue;
        }
        const map = new Map((s[c] as unknown as Rec[]).map((x) => [keyOf(c, x), x]));
        const added: Rec[] = [];
        for (const x of incoming) {
          const k = keyOf(c, x);
          if (opts.skip?.(c, k)) continue;
          if (map.has(k)) map.set(k, x);
          else added.push(x);
        }
        next[c] = [...added, ...map.values()];
      }
      for (const d of DOCS) if (part[d] !== undefined) next[d] = part[d];
      return next as Partial<DBData>;
    });
  } finally {
    applying = false;
  }
  if (part.media) registerMedia(part.media as MediaItem[]);
}

// ---- the public website ------------------------------------------------------------------------

const SITE_CACHE = 'sutar-site-cache';
/** Changes with every build, so a copy saved by an older version of the website is not used. */
const BUILD = import.meta.url;
type PublicSite = Records & { ready: boolean; features?: Features };

function applySite(r: PublicSite) {
  if (adminLoaded) return;
  if (r.features) useFeatures.setState(r.features);
  if (!r.ready) return;
  const lists = Object.fromEntries(COLLECTIONS.filter((c) => r[c]).map((c) => [c, r[c]])) as Records;
  mergeRecords({ ...lists, settings: r.settings, site: r.site, estimator: r.estimator, areas: r.areas }, { replace: true });
}

async function latestSite() {
  try {
    const r = await api<PublicSite>('/public/site');
    applySite(r);
    if (r.ready) localStorage.setItem(SITE_CACHE, JSON.stringify({ build: BUILD, site: r }));
  } catch {
    // offline: the copy from the last visit (or the built-in content) stays
  }
}

/** Loads the website content: the copy from the last visit at once (if there is one), and the latest from the server. */
export function startPublic(): { cached: boolean; latest: Promise<void> } {
  let cached = false;
  try {
    const copy = JSON.parse(localStorage.getItem(SITE_CACHE) ?? 'null') as { build?: string; site?: PublicSite } | null;
    if (copy?.site && copy.build === BUILD) {
      applySite(copy.site);
      cached = true;
    }
  } catch {
    // no copy, or storage blocked
  }
  return { cached, latest: latestSite() };
}

// ---- the admin panel ---------------------------------------------------------------------------

interface Pending {
  docs: Partial<Record<DocKey, unknown>>;
  counters?: Record<string, number>;
  upsert: Map<Collection, Map<string, object>>;
  remove: Map<Collection, Set<string>>;
}
const emptyPending = (): Pending => ({ docs: {}, upsert: new Map(), remove: new Map() });
let pending = emptyPending();
let inFlight: Pending | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let poller: ReturnType<typeof setInterval> | undefined;
let unsubscribe: (() => void) | undefined;
let lastAt = '';

const ups = (p: Pending, c: Collection) => p.upsert.get(c) ?? p.upsert.set(c, new Map()).get(c)!;
const rms = (p: Pending, c: Collection) => p.remove.get(c) ?? p.remove.set(c, new Set()).get(c)!;
const isDirty = (c: Collection, k: string) => [pending, inFlight].some((p) => p && (p.upsert.get(c)?.has(k) || p.remove.get(c)?.has(k)));

function track(next: DBData, prev: DBData) {
  for (const d of DOCS) if (next[d] !== prev[d]) pending.docs[d] = next[d];
  if (next.counters !== prev.counters) pending.counters = next.counters;
  for (const c of COLLECTIONS) {
    const before = prev[c] as unknown as Rec[];
    const after = next[c] as unknown as Rec[];
    if (before === after) continue;
    const old = new Map(before.map((x) => [keyOf(c, x), x]));
    const seen = new Set<string>();
    for (const x of after) {
      const k = keyOf(c, x);
      seen.add(k);
      if (old.get(k) !== x) {
        ups(pending, c).set(k, x);
        pending.remove.get(c)?.delete(k);
      }
    }
    for (const k of old.keys()) {
      if (seen.has(k)) continue;
      rms(pending, c).add(k);
      pending.upsert.get(c)?.delete(k);
    }
  }
  schedule(600);
}

function schedule(ms: number) {
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), ms);
}

const hasChanges = (p: Pending) => Object.keys(p.docs).length > 0 || !!p.counters || [...p.upsert.values()].some((m) => m.size) || [...p.remove.values()].some((s) => s.size);

function bodyOf(p: Pending) {
  return {
    docs: p.docs,
    counters: p.counters,
    upsert: Object.fromEntries([...p.upsert].filter(([, m]) => m.size).map(([c, m]) => [c, [...m.values()]])),
    remove: Object.fromEntries([...p.remove].filter(([, s]) => s.size).map(([c, s]) => [c, [...s]])),
  };
}

/** Sends the changes made so far. Returns false when they could not be saved (they are kept and retried). */
export async function flush(): Promise<boolean> {
  clearTimeout(timer);
  if (inFlight) {
    schedule(400);
    return true;
  }
  if (!hasChanges(pending)) return true;
  inFlight = pending;
  pending = emptyPending();
  useSync.setState({ status: 'saving' });
  try {
    const r = await api<{ at: string; notices: Notice[] }>('/admin/sync', { body: bodyOf(inFlight), admin: true });
    inFlight = null;
    if (r.notices.length) mergeRecords({ notices: r.notices }, { skip: isDirty });
    useSync.setState({ status: hasChanges(pending) ? 'saving' : 'idle', error: undefined });
    if (hasChanges(pending)) schedule(200);
    return true;
  } catch (e) {
    // Keep the changes for the next try, unless something newer replaced them meanwhile.
    const failed = inFlight!;
    inFlight = null;
    for (const [k, v] of Object.entries(failed.docs)) if (!(k in pending.docs)) pending.docs[k as DocKey] = v;
    if (failed.counters && !pending.counters) pending.counters = failed.counters;
    for (const [c, m] of failed.upsert) for (const [k, v] of m) if (!isDirty(c, k)) ups(pending, c).set(k, v);
    for (const [c, s] of failed.remove) for (const k of s) if (!isDirty(c, k)) rms(pending, c).add(k);
    useSync.setState({ status: 'error', error: e instanceof Error ? e.message : 'Could not save' });
    if (!(e instanceof ApiError && e.status === 401)) schedule(10_000);
    return false;
  }
}

async function pull() {
  // A panel left open in a background tab does not keep the database awake.
  if (!adminLoaded || !lastAt || document.visibilityState === 'hidden') return;
  try {
    const r = await api<{ at: string; docs: Records; items: Records; counters: DBData['counters'] }>(`/admin/changes?since=${encodeURIComponent(lastAt)}`, { admin: true });
    lastAt = r.at;
    const docs = Object.fromEntries(Object.entries(r.docs).filter(([k]) => !(k in pending.docs) && !(inFlight && k in inFlight.docs)));
    mergeRecords({ ...r.items, ...docs }, { skip: isDirty });
    const local = useDB.getState().counters;
    const counters = Object.fromEntries(Object.entries(local).map(([k, v]) => [k, Math.max(v, r.counters[k as keyof typeof local] ?? 0)])) as DBData['counters'];
    if (JSON.stringify(counters) !== JSON.stringify(local)) {
      applying = true;
      try { useDB.setState({ counters }); } finally { applying = false; }
    }
  } catch {
    // try again on the next round
  }
}
const onFocus = () => void pull();

/** Loads everything for the admin panel and starts saving changes. */
export async function startAdmin(): Promise<'ok' | 'empty' | 'signed-out'> {
  try {
    const r = await api<{ data: Partial<DBData>; at: string; features: Features }>('/admin/state', { admin: true });
    useFeatures.setState(r.features);
    if (!r.data.settings) {
      useSync.setState({ empty: true, ready: true });
      return 'empty';
    }
    adminLoaded = true;
    lastAt = r.at;
    const { counters, ...rest } = r.data;
    mergeRecords(rest as Records, { replace: true });
    applying = true;
    try { useDB.setState({ counters: { ...useDB.getState().counters, ...counters } }); } finally { applying = false; }
    unsubscribe?.();
    unsubscribe = useDB.subscribe((next, prev) => { if (!applying) track(next, prev); });
    clearInterval(poller);
    poller = setInterval(() => void pull(), 30_000);
    document.addEventListener('visibilitychange', onFocus);
    useSync.setState({ ready: true, empty: false });
    return 'ok';
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return 'signed-out';
    throw e;
  }
}

/** First sign-in on an empty database: saves the starting content. */
export async function setUpDatabase(): Promise<void> {
  await api('/admin/seed', { body: { data: createInitialData() }, admin: true });
  await startAdmin();
}

export async function stopAdmin(): Promise<void> {
  await flush();
  unsubscribe?.();
  unsubscribe = undefined;
  clearInterval(poller);
  document.removeEventListener('visibilitychange', onFocus);
  adminToken.clear();
  adminLoaded = false;
  useSync.setState({ ready: false, empty: false, status: 'idle', error: undefined });
}

export const isAdminLoaded = () => adminLoaded;
