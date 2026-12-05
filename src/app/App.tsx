// The page layout: court on top (or left), controls under it (or in a rail on the right). Same markup and ids as the legacy board.
import { ui, setUi, isWide } from './uiState.ts';
import { closeSheet } from './actions.ts';
import { store } from './state.ts';
import { t, rotName, phaseName } from './text.ts';
import { toastText, toastOn } from './toast.ts';
import { doImport } from './hash.ts';
import Court from './court/Court.tsx';
import Transport from './Transport.tsx';
import Verdict from './Verdict.tsx';
import Controls from './Controls.tsx';
import Nav from './Nav.tsx';
import Sheets from './sheets/Sheets.tsx';
import { btnClass } from './sheets/bits.tsx';

function Banner() {
  return (
    <div class="banner" id="banner" hidden={!ui.pending}>
      <span id="bannerText">{t('team.fromLink.found')}</span>
      <span class="banner-btns">
        <button
          type="button"
          class={btnClass('primary', true)}
          id="bannerLoad"
          onClick={() => {
            if (ui.pending) doImport(ui.pending);
          }}
        >
          {t('team.fromLink.load')}
        </button>
        <button
          type="button"
          class={btnClass('plain', true)}
          id="bannerIgnore"
          onClick={() =>
            setUi(u => {
              u.pending = null;
            })
          }
        >
          {t('team.fromLink.ignore')}
        </button>
      </span>
    </div>
  );
}

export default function App() {
  return (
    <div class={ui.quiz.on ? 'app is-quiz' : 'app'} id="app">
      <header class="top">
        <h1 id="appTitle">{t('app.title')}</h1>
        <p class="top-sub" id="appSub">
          {rotName(store.match.step) + ', ' + phaseName(store.match.weServe)}
        </p>
      </header>
      <Banner />
      <main class="stage">
        <Court />
        <Transport />
        <Verdict />
      </main>
      <div class="side">
        <Controls />
        <Nav />
        <Sheets />
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the scrim is a tap target behind an open sheet; keyboard users close it with the sheet's × button or its tab */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: as above, the keyboard way to close a sheet is its × button or its tab */}
      <div class="scrim" id="scrim" hidden={isWide() || !ui.sheet || ui.sheet === 'quiz'} onClick={closeSheet}></div>
      <div class={toastOn() ? 'toast on' : 'toast'} id="toast" role="status" aria-live="polite">
        {toastText()}
      </div>
    </div>
  );
}
