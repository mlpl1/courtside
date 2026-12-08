// The page layout: court on top (or left), controls under it (or in a rail on the right). Same markup and ids as the legacy board.
import { ui, frozen, setUi, isWide } from './uiState.ts';
import { closeSheet } from './actions.ts';
import { store } from './state.ts';
import { t, rotName, phaseName, listOf, planName, dayText } from './text.ts';
import { toastText, toastOn } from './toast.ts';
import { doImport } from './hash.ts';
import Court from './court/Court.tsx';
import Transport from './Transport.tsx';
import Verdict from './Verdict.tsx';
import Controls from './Controls.tsx';
import Nav from './Nav.tsx';
import Sheets from './sheets/Sheets.tsx';
import { btnClass } from './sheets/bits.tsx';

// what the banner says about the link: whose plans and from when, and whether they are older than the ones on this board
function bannerText(): string {
  const p = ui.pending;
  if (!p) return '';
  const text = p.day > 0 ? t('team.fromLink.plans', { plans: listOf(p.plans.map(planName)), date: dayText(p.day) }) : t('team.fromLink.found');
  // the newest plans on this board: the last link loaded, or a plan or call changed here since (all UTC day numbers)
  const newest = Math.max(store.from, ...store.plans.map(pl => pl.at || 0), ...store.calls.map(c => c.at || 0));
  return newest > 0 && p.day > 0 && p.day < newest ? text + ' ' + t('team.fromLink.older', { date: dayText(newest) }) : text;
}

function Banner() {
  return (
    <div
      class="flex flex-wrap items-center justify-between gap-2.5 rounded-md bg-level-bg px-2.5 py-2 font-semibold text-fg text-md wide:col-span-full"
      id="banner"
      hidden={!ui.pending}
    >
      <span id="bannerText">{bannerText()}</span>
      <span class="flex gap-1.5">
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
    <div class={frozen() ? 'app is-quiz' : 'app'} id="app">
      <header class="hidden wide:col-span-full wide:flex wide:items-baseline wide:gap-3.5">
        <h1 class="font-bold text-[26px] leading-[1.1]" id="appTitle">
          {t('app.title')}
        </h1>
        <p class="text-base text-muted" id="appSub">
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
