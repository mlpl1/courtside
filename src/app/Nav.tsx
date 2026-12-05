// The tab bar (Rally, Score, Team, Quiz, Rules) and the language button.
import type { SheetName } from './types.ts';
import { ui } from './uiState.ts';
import { t, tf, lang } from './text.ts';
import { toggleSheet, toggleLang } from './actions.ts';

export const SHEETS: SheetName[] = ['rally', 'score', 'team', 'quiz', 'rules'];

export default function Nav() {
  return (
    <nav
      class="sticky bottom-0 z-30 -mx-4 grid h-(--nav-h) flex-none grid-cols-[repeat(5,minmax(0,1fr))_auto] items-center gap-0.5 border-t border-line bg-bg px-2.5 wide:static wide:mx-0 wide:mt-1 wide:h-auto wide:border-t-0 wide:bg-transparent wide:px-0"
      id="nav"
    >
      {SHEETS.map(s => (
        <button
          type="button"
          class="h-11 min-w-0 truncate rounded-md border-0 bg-transparent px-0.5 py-0 font-semibold text-muted text-small short:h-10 wide:h-10 wide:text-button aria-expanded:bg-ink aria-expanded:text-ink-fg"
          id={'tab-' + s}
          data-sheet={s}
          aria-expanded={tf(ui.sheet === s)}
          aria-controls={'sheet-' + s}
          onClick={() => toggleSheet(s)}
        >
          {t(`app.tab.${s}`)}
        </button>
      ))}
      <button
        type="button"
        class="ml-1 h-9 min-w-11 rounded-full border border-line bg-panel font-bold text-label"
        id="langBtn"
        aria-label={t('app.lang.label') + ': ' + t(`app.lang.${lang()}`)}
        onClick={toggleLang}
      >
        {lang().toUpperCase()}
      </button>
    </nav>
  );
}
