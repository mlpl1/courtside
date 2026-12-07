// Previous / play / next, the stage title with its badge, and the scrubber.
import { createEffect } from 'solid-js';
import { frozen } from './uiState.ts';
import { t } from './text.ts';
import { ICON_FILLED, ICON_BTN, PLAY_BTN } from './look.ts';
import IconPrev from '~icons/lucide/skip-back';
import IconPlay from '~icons/lucide/play';
import IconPause from '~icons/lucide/pause';
import IconNext from '~icons/lucide/skip-forward';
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
    <div class="transport flex items-center gap-1.5" inert={frozen()}>
      <button type="button" class={`${ICON_BTN} size-11`} id="btnPrev" aria-label={t('rally.aria.prev')} onClick={stepPrev}>
        <IconPrev class={ICON_FILLED} aria-hidden="true" />
      </button>
      <button
        type="button"
        class={`${PLAY_BTN} size-11`}
        id="btnPlay"
        aria-label={t(playing() ? 'rally.aria.pause' : 'rally.aria.play')}
        onClick={() => setPlaying(!playing())}
      >
        {playing() ? <IconPause class={ICON_FILLED} aria-hidden="true" /> : <IconPlay class={ICON_FILLED} aria-hidden="true" />}
      </button>
      <button type="button" class={`${ICON_BTN} size-11`} id="btnNext" aria-label={t('rally.aria.next')} onClick={stepNext}>
        <IconNext class={ICON_FILLED} aria-hidden="true" />
      </button>
      <div class="flex h-11 min-w-0 flex-auto flex-col justify-between">
        <div class="flex min-w-0 items-baseline justify-between gap-2">
          <h2 class="min-w-0 truncate font-bold text-lg leading-[1.15]" id="stageTitle">
            {info().title}
          </h2>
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
            if (!frozen()) scrubTo(+e.currentTarget.value);
          }}
        />
      </div>
    </div>
  );
}
