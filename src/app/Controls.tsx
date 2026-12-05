// Scenario buttons, the six rotations, and the score bar with the serve switch and undo.
import VB from '../core.js';
import type { Scenario } from '../core.js';
import { store } from './state.ts';
import { ui } from './uiState.ts';
import { t, tf, nameOf, rotName } from './text.ts';
import { ICON, ICON_BTN } from './look.ts';
import { chooseScenario, setStep, recordRally, undoRally, toggleServe } from './actions.ts';

const SIDE_ZONE = { R: 4, C: 3, L: 2 } as const;
const SCENARIOS: Scenario[] = ['start', 'attack', 'free'];
// a row of equal buttons: the scenarios, the rotations
const ROW = 'grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-1';

export default function Controls() {
  const m = () => store.match;
  const over = () => VB.setOver(store.match);
  return (
    <section class="controls flex flex-col gap-1.5 short:gap-[5px] wide:flex-none wide:flex-col-reverse wide:gap-2" inert={ui.quiz.on}>
      {/* biome-ignore lint/a11y/useSemanticElements: a row of buttons named by aria-label; a <fieldset> would need a <legend> and a reset of its default border, padding and min-width */}
      <div class={ROW} id="scen" role="group" aria-label={t('rally.aria.scenario')}>
        {SCENARIOS.map(s => {
          const on = () => store.view.scenario === s;
          const tagged = () => s === 'attack' && on();
          return (
            <button
              type="button"
              class="h-9.5 min-w-0 truncate rounded-md border border-line bg-panel px-1 py-0 font-semibold text-muted text-small short:h-9 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ink-fg"
              data-scen={s}
              aria-pressed={tf(on())}
              aria-label={tagged() ? t('rally.scenario.attack') + ', ' + t(`rally.side.${store.view.side}`) + '. ' + t('rally.aria.cycle') : undefined}
              onClick={() => chooseScenario(s)}
            >
              {t(`rally.scenario.${s}`)}
              {tagged() ? (
                <span class="zone-tag ml-[5px] inline-flex items-center gap-[3px] rounded-full border-[1.5px] border-current py-0 pr-1.5 pl-1 align-[1px] text-[12px] leading-[1.3]">
                  <svg class="size-[11px]" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M12 5a7 7 0 106.3 4M12 5l3.5-3M12 5l3.5 3"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.6"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                  {SIDE_ZONE[store.view.side]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a row of buttons named by aria-label; a <fieldset> would need a <legend> and a reset of its default border, padding and min-width */}
      <div class={ROW} id="rots" role="group" aria-label={t('court.aria.rotations')}>
        {[0, 1, 2, 3, 4, 5].map(s => (
          <button
            type="button"
            class="h-11 min-w-0 truncate rounded-md border border-line bg-panel px-1 py-0 font-bold text-[17px] text-muted short:h-10 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ink-fg"
            data-step={s}
            aria-pressed={tf(m().step === s)}
            aria-label={t('court.aria.rotation', { rot: rotName(s), server: nameOf(VB.lineup(s, true, store.set).server) })}
            onClick={() => setStep(s)}
          >
            {rotName(s)}
          </button>
        ))}
      </div>
      <div class="score" id="score">
        <button
          type="button"
          class="team us"
          id="btnUs"
          aria-label={t('score.us') + ' ' + m().us + '. ' + t('score.aria.usWon')}
          disabled={over()}
          onClick={() => recordRally(true)}
        >
          <span class="lbl" id="lblUs">
            {t('score.us')}
          </span>
          <b id="scoreUs">{m().us}</b>
          <span class="plus" aria-hidden="true">
            +
          </span>
        </button>
        <button
          type="button"
          class="serve-switch"
          id="serveSwitch"
          role="switch"
          aria-checked={tf(m().weServe)}
          aria-label={t('score.aria.serveSwitch') + ': ' + t(m().weServe ? 'score.serve.us' : 'score.serve.them')}
          onClick={toggleServe}
        >
          <span class="track">
            <span class="knob"></span>
          </span>
          <span class="cap" id="serveCap">
            {over() ? t(m().us > m().them ? 'score.set.won' : 'score.set.lost') : t(m().weServe ? 'score.serve.us' : 'score.serve.them')}
          </span>
        </button>
        <button
          type="button"
          class="team them"
          id="btnThem"
          aria-label={t('score.them') + ' ' + m().them + '. ' + t('score.aria.themWon')}
          disabled={over()}
          onClick={() => recordRally(false)}
        >
          <span class="plus" aria-hidden="true">
            +
          </span>
          <b id="scoreThem">{m().them}</b>
          <span class="lbl" id="lblThem">
            {t('score.them')}
          </span>
        </button>
        <button
          type="button"
          class={`${ICON_BTN} h-12 w-11 short:h-11 wide:h-17`}
          id="btnUndo"
          aria-label={t('score.aria.undo')}
          disabled={!m().hist.length}
          onClick={undoRally}
        >
          <svg class={ICON} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 6L4 11l5 5v-3.5h5.5a3.5 3.5 0 010 7H9v2.5h5.5a6 6 0 000-12H9z" />
          </svg>
        </button>
      </div>
    </section>
  );
}
