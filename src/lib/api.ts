// Talks to the backend (ss-backend). Only used when VITE_API_URL is set; the preview runs on local data.
import { API_URL } from './config';

const TOKEN_KEY = 'sutar-admin-token';

export const adminToken = {
  get: (): string | null => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t: string) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* private mode */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } },
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown; admin?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  // No extra headers on plain requests: the HTML already fetches /public/site ahead (vite-pages.ts), and
  // the browser only uses that answer for an identical request.
  const headers: Record<string, string> = {};
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  const t = init.admin ? adminToken.get() : null;
  if (t) headers.Authorization = `Bearer ${t}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL.replace(/\/$/, '')}/api${path}`, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'), headers, signal: init.signal,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your internet connection and try again.');
  }
  const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) {
    if (res.status === 401 && init.admin) adminToken.clear();
    throw new ApiError(res.status, (data as { error?: string } | undefined)?.error ?? `Something went wrong (${res.status}). Please try again.`);
  }
  return data as T;
}
