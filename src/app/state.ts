// The one object the page saves (localStorage "vrb3"), as a Solid store.
// Every change goes through mutate(): the core's own functions edit a draft, and the change is applied at once,
// so the next line already reads the new state (Solid 2 would otherwise apply it on the next microtask).
import { createStore, createSignal, snapshot as plain, flush } from 'solid-js';
import VB from '../core.js';
import type { Store } from '../core.js';

const LS_KEY = 'vrb3';
const [store, setStore] = createStore<Store>(VB.defaultStore());
const [storageOk, setStorageOk] = createSignal(true);
export { store, storageOk };

export function mutate<T>(fn: (draft: Store) => T): T {
  let result!: T;
  flush(() => setStore(draft => { result = fn(draft); }));          // a block body: fn's result never replaces the store
  return result;
}

export function replaceStore(data: Store): void {
  mutate(d => {
    const target = d as unknown as Record<string, unknown>, source = data as unknown as Record<string, unknown>;
    for (const k of Object.keys(target)) if (!(k in source)) delete target[k];
    for (const k in source) target[k] = source[k];
  });
}

export const snapshot = (): Store => JSON.parse(JSON.stringify(plain(store)));

export function loadStore(hotSnapshot?: unknown): void {
  let ok = true, raw: string | null = null, data: unknown = null;
  try { raw = localStorage.getItem(LS_KEY); } catch (e) { ok = false; }
  if (raw) { try { data = JSON.parse(raw); } catch (e) { data = null; } }
  if (hotSnapshot && typeof hotSnapshot === 'object' && (hotSnapshot as { v?: unknown }).v === 1) data = hotSnapshot;    // hot reload keeps the live state
  replaceStore(VB.sanitizeStore(data));
  if (ok) { try { localStorage.setItem(LS_KEY + ':probe', '1'); localStorage.removeItem(LS_KEY + ':probe'); } catch (e) { ok = false; } }
  flush(() => setStorageOk(ok));
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
export function saveNow(): void {
  clearTimeout(saveTimer);
  if (!storageOk()) return;
  try { localStorage.setItem(LS_KEY, JSON.stringify(plain(store))); } catch (e) { flush(() => setStorageOk(false)); }
}
export function save(): void { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 200); }
