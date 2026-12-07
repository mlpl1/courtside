// The strip under the court: the verdict at the whistle, the play after it. On a phone it opens the Rally sheet.
import { ui, frozen, isWide } from './uiState.ts';
import { info } from './engine.ts';
import { showSheet } from './actions.ts';
import { tf } from './text.ts';

export default function Verdict() {
  return (
    <button
      type="button"
      class="info"
      id="verdict"
      data-state={info().state}
      tabindex={isWide() ? -1 : 0}
      aria-expanded={isWide() ? undefined : tf(ui.sheet === 'rally')}
      aria-controls={isWide() ? undefined : 'sheet-rally'}
      onClick={() => {
        if (!isWide() && !frozen()) showSheet(ui.sheet === 'rally' ? null : 'rally');
      }}
    >
      <span id="stageText" aria-live="polite">
        {info().text}
      </span>
    </button>
  );
}
