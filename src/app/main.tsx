// Start-up: load the saved board, render it, and save again when the page is hidden or left.
import { createEffect } from 'solid-js';
import { render } from '@solidjs/web';
import './fonts.css';
import '../styles.css';
import { store, loadStore, saveNow, storageOk } from './state.ts';
import { setUi } from './uiState.ts';
import { rebuild } from './engine.ts';
import { lang, t } from './text.ts';
import { checkHash } from './hash.ts';
import { toast } from './toast.ts';
import { wireKeyboard } from './keyboard.ts';
import { syncThemeColor } from './themeColor.ts';
import App from './App.tsx';

function start(): void {
  syncThemeColor();
  loadStore();
  setUi(u => {
    u.quiz.who = store.me ?? 'any'; // the quiz starts with the player who uses this device
  });
  rebuild();
  render(() => {
    createEffect(lang, l => {
      document.documentElement.lang = l;
    });
    return <App />;
  }, document.body);
  checkHash();
  addEventListener('hashchange', checkHash);
  wireKeyboard();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
  });
  addEventListener('pagehide', saveNow);
  if (!storageOk()) toast(t('team.storeOff'), 5000);
  document.addEventListener('touchstart', () => {}, { passive: true }); // iOS Safari shows :active (the pressed buttons) only with one
  registerWorker();
}

// Offline use and installing: the service worker (public/sw.js) caches the page on the published site.
// Not in the dev server (it would cache what Vite serves), and not from file://, where there are no service workers.
function registerWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  navigator.serviceWorker.register('./sw.js').catch(e => console.warn('Offline use is not available:', e));
}
start();
