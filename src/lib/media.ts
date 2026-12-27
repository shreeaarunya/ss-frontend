// Photos uploaded in the admin panel. In this preview they are resized in the browser and
// kept in IndexedDB (localStorage is far too small for photos); the rest of the app only
// stores a reference like "idb:img_ab12". With the backend, uploads go to Cloudinary and the
// library entry carries the photo's address, so the same references keep working everywhere.
import { useEffect, useState } from 'react';
import type { MediaItem, MediaRef } from '@/types';
import { iso, uid } from './utils';
import { PREVIEW } from './config';
import { api } from './api';

const DB_NAME = 'sutar-solutions-media';
const STORE = 'images';
const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

let opening: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Could not open photo storage'));
    });
  }
  return opening;
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Photo storage error'));
      }),
  );
}

const urls = new Map<string, string>();

/** With a backend, library photos live on Cloudinary; their refs stay "idb:<id>" and resolve to that address. */
export function registerMedia(items: MediaItem[]): void {
  for (const m of items) if (m.url) urls.set(m.id, m.url);
}

/** Uploads one prepared photo straight to Cloudinary, with a signature from the backend. */
async function uploadToCloud(blob: Blob, name: string): Promise<MediaItem> {
  const sig = await api<{ url: string; apiKey: string; timestamp: number; folder: string; signature: string }>('/admin/uploads/sign', { method: 'POST', admin: true });
  const form = new FormData();
  form.append('file', blob, name);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('folder', sig.folder);
  form.append('signature', sig.signature);
  const res = await fetch(sig.url, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Upload failed');
  const r = (await res.json()) as { public_id: string; secure_url: string; width: number; height: number; bytes: number; format: string };
  return { id: r.public_id, url: r.secure_url, name: name.replace(/\.[^.]+$/, ''), width: r.width, height: r.height, size: r.bytes, type: `image/${r.format}`, createdAt: iso() };
}

export const isStoredRef = (ref?: MediaRef): boolean => !!ref && ref.startsWith('idb:');
export const refFor = (id: string): MediaRef => `idb:${id}`;
export const idFromRef = (ref: MediaRef): string => ref.slice(4);

/** Synchronous lookup, so already-loaded photos render without a flash. */
export function cachedUrl(ref?: MediaRef): string | undefined {
  if (!ref) return undefined;
  return isStoredRef(ref) ? urls.get(idFromRef(ref)) : ref;
}

export async function resolveMedia(ref?: MediaRef): Promise<string | undefined> {
  if (!ref) return undefined;
  if (!isStoredRef(ref)) return ref;
  const id = idFromRef(ref);
  const hit = urls.get(id);
  if (hit) return hit;
  try {
    const blob = await run<Blob | undefined>('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>);
    if (!blob) return undefined;
    const url = URL.createObjectURL(blob);
    urls.set(id, url);
    return url;
  } catch {
    return undefined;
  }
}

export async function deleteStored(id: string): Promise<void> {
  const url = urls.get(id);
  if (url) URL.revokeObjectURL(url);
  urls.delete(id);
  await run('readwrite', (s) => s.delete(id));
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Downscales a photo so its longer side is at most `maxSide`, as WebP (or JPEG). */
async function prepare(file: File, maxSide: number): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot process photos.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  let blob = await canvasBlob(canvas, 'image/webp', 0.84);
  if (!blob || blob.type !== 'image/webp') blob = await canvasBlob(canvas, 'image/jpeg', 0.86);
  if (!blob) throw new Error('Could not process this photo.');
  return { blob, width, height };
}

/** Resizes and stores photos. Returns the library entries for the ones that worked. */
export async function importPhotos(files: File[], maxSide = 2400): Promise<{ items: MediaItem[]; failed: string[] }> {
  const items: MediaItem[] = [];
  const failed: string[] = [];
  for (const file of files) {
    if (!file.type.startsWith('image/') || file.size > MAX_UPLOAD_BYTES) {
      failed.push(file.name);
      continue;
    }
    try {
      const { blob, width, height } = await prepare(file, maxSide);
      if (!PREVIEW) {
        const item = await uploadToCloud(blob, file.name);
        registerMedia([item]);
        items.push(item);
        continue;
      }
      const id = uid('img_');
      await run('readwrite', (s) => s.put(blob, id));
      urls.set(id, URL.createObjectURL(blob));
      items.push({ id, name: file.name.replace(/\.[^.]+$/, ''), width, height, size: blob.size, type: blob.type, createdAt: iso() });
    } catch {
      failed.push(file.name);
    }
  }
  return { items, failed };
}

export type MediaState = { url?: string; status: 'empty' | 'loading' | 'ready' | 'missing' };

/** Resolves a MediaRef to something an <img> can show. */
export function useMedia(ref?: MediaRef): MediaState {
  const [state, setState] = useState<MediaState>(() => {
    if (!ref) return { status: 'empty' };
    const url = cachedUrl(ref);
    return url ? { url, status: 'ready' } : { status: 'loading' };
  });
  useEffect(() => {
    let alive = true;
    if (!ref) {
      setState({ status: 'empty' });
    } else {
      const url = cachedUrl(ref);
      if (url) setState({ url, status: 'ready' });
      else {
        setState({ status: 'loading' });
        void resolveMedia(ref).then((u) => {
          if (alive) setState(u ? { url: u, status: 'ready' } : { status: 'missing' });
        });
      }
    }
    return () => {
      alive = false;
    };
  }, [ref]);
  return state;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
