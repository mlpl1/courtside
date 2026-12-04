// Start-up: load the saved board, render it, and save again when the page is hidden or left.
import { createEffect } from 'solid-js';
import { render } from '@solidjs/web';
import './fonts.css';
import '../styles.css';
import { loadStore, saveNow, storageOk } from './state.ts';
import { rebuild } from './engine.ts';
import { lang, t } from './text.ts';
import { checkHash } from './hash.ts';
import { toast } from './toast.ts';
import { wireKeyboard } from './keyboard.ts';
import App from './App.tsx';

function start(): void {
  loadStore();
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
}
start();
