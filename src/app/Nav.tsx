// The tab bar (Rally, Score, Team, Quiz, Rules) and the language button.
import type { SheetName } from './types.ts';
import { ui } from './uiState.ts';
import { t, tf, lang } from './text.ts';
import { toggleSheet, toggleLang } from './actions.ts';

export const SHEETS: SheetName[] = ['rally', 'score', 'team', 'quiz', 'rules'];

export default function Nav() {
  return (
    <nav class="nav" id="nav">
      {SHEETS.map(s => (
        <button
          type="button"
          class="tab"
          id={'tab-' + s}
          data-sheet={s}
          aria-expanded={tf(ui.sheet === s)}
          aria-controls={'sheet-' + s}
          onClick={() => toggleSheet(s)}
        >
          {t(`app.tab.${s}`)}
        </button>
      ))}
      <button type="button" class="lang" id="langBtn" aria-label={t('app.lang.label') + ': ' + t(`app.lang.${lang()}`)} onClick={toggleLang}>
        {lang().toUpperCase()}
      </button>
    </nav>
  );
}
