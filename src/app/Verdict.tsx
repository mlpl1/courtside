// The strip under the court: the verdict at the whistle, the play after it. On a phone it opens the Rally sheet.
import { ui, isWide } from './uiState.ts';
import { info } from './engine.ts';
import { showSheet } from './actions.ts';

export default function Verdict() {
  return (
    <button
      type="button"
      class="info"
      id="verdict"
      data-state={info().state}
      aria-live="polite"
      tabindex={isWide() ? -1 : 0}
      onClick={() => {
        if (!isWide() && !ui.quiz.on) showSheet(ui.sheet === 'rally' ? null : 'rally');
      }}
    >
      <span id="stageText">{info().text}</span>
    </button>
  );
}
