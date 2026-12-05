// Previous / play / next, the stage title with its badge, and the scrubber.
import { createEffect } from 'solid-js';
import { ui } from './uiState.ts';
import { t } from './text.ts';
import { stageTitle } from './text.ts';
import { court, info, playing, script, stage, setPlaying, stepNext, stepPrev, scrubTo, kick } from './engine.ts';

export default function Transport() {
  const max = () => script().stages.length - 1;
  let scrub!: HTMLInputElement;
  // the engine moves the thumb every frame; the range's max follows the script
  createEffect(max, m => {
    scrub.max = String(m);
    kick();
  });
  return (
    <div class="transport" inert={ui.quiz.on}>
      <button type="button" class="ic" id="btnPrev" aria-label={t('rally.aria.prev')} onClick={stepPrev}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 5h2.5v14H6zM19 5v14l-9.5-7z" />
        </svg>
      </button>
      <button
        type="button"
        class="ic play"
        id="btnPlay"
        aria-label={t(playing() ? 'rally.aria.pause' : 'rally.aria.play')}
        onClick={() => setPlaying(!playing())}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" id="playIcon">
          {playing() ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5l12 7-12 7z" />}
        </svg>
      </button>
      <button type="button" class="ic" id="btnNext" aria-label={t('rally.aria.next')} onClick={stepNext}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15.5 5H18v14h-2.5zM5 5l9.5 7L5 19z" />
        </svg>
      </button>
      <div class="now">
        <div class="now-head">
          <h2 id="stageTitle">{info().title}</h2>
          <span class="badge" id="badge" data-state={info().state} hidden={!info().badge}>
            {info().badge}
          </span>
        </div>
        <input
          ref={e => {
            scrub = e;
            court.scrub = e;
          }}
          type="range"
          id="scrub"
          min="0"
          max="4"
          step="0.01"
          value="0"
          aria-label={t('rally.aria.scrub')}
          aria-valuetext={stageTitle(script(), script().stages[Math.min(stage(), max())].id)}
          onInput={e => {
            if (!ui.quiz.on) scrubTo(+e.currentTarget.value);
          }}
        />
      </div>
    </div>
  );
}
