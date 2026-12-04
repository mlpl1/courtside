// The five sheets. All five sections are always in the page; only the last one opened has content, so a closing
// sheet keeps its content while it slides away and closed sheets do no work.
import { Show, createMemo, createEffect } from 'solid-js';
import type { SheetName } from '../types.ts';
import { ui, isWide } from '../uiState.ts';
import { onWide } from '../actions.ts';
import { SHEETS } from '../Nav.tsx';
import Rally from './Rally.tsx';
import Score from './Score.tsx';
import Team from './Team.tsx';
import Quiz from './Quiz.tsx';
import Rules from './Rules.tsx';

const CONTENT = { rally: Rally, score: Score, team: Team, quiz: Quiz, rules: Rules };

export default function Sheets() {
  const shown = createMemo<SheetName | null>(prev => ui.sheet || prev || null);
  createEffect(isWide, wide => {
    onWide(wide);
  });
  return (
    <div class="sheets" id="sheets">
      {SHEETS.map(s => {
        const Content = CONTENT[s];
        return (
          <section class={ui.sheet === s ? 'sheet open' : 'sheet'} id={'sheet-' + s} aria-labelledby={'tab-' + s}>
            <Show when={shown() === s}>
              <Content />
            </Show>
          </section>
        );
      })}
    </div>
  );
}
