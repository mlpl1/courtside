// Start-up. Inside the Claude viewer the page keeps its state across a republish through the hot-reload hooks.
import { createEffect } from 'solid-js';
import { render } from '@solidjs/web';
import './fonts.css';
import '../styles.css';
import { loadStore, saveNow, snapshot, storageOk } from './state.ts';
import { rebuild } from './engine.ts';
import { lang, t } from './text.ts';
import { checkHash } from './hash.ts';
import { toast } from './toast.ts';
import { wireKeyboard } from './keyboard.ts';
import App from './App.tsx';

interface Hot { snapshot?: (fn: () => unknown) => void; ready?: (fn: (data?: unknown) => void) => void; data?: unknown }
const hot: Hot | undefined = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

function start(hotData?: unknown): void {
  loadStore(hotData);
  rebuild();
  render(() => {
    createEffect(lang, l => { document.documentElement.lang = l; });
    return <App />;
  }, document.body);
  checkHash();
  addEventListener('hashchange', checkHash);
  wireKeyboard();
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  addEventListener('pagehide', saveNow);
  if (!storageOk()) toast(t('team.storeOff'), 5000);
}
try { if (hot && hot.snapshot) hot.snapshot(() => snapshot()); } catch (e) { /* outside the viewer */ }
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data ? hot.data : null);
