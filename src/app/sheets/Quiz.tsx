// Quiz sheet: "where do you stand in P4 on receive?" Place the puck on the court, then check.
import { Show } from 'solid-js';
import VB from '../../core.js';
import type { Id, QuizKinds } from '../../core.js';
import { ui, setUi } from '../uiState.ts';
import { t, pickName, nameOf, quizAsk, pairText, metres } from '../text.ts';
import { infoModel } from '../court/draw.ts';
import { quizStart, quizNext, quizCheck, quizStop } from '../actions.ts';
import { SheetHead, Field, Btn } from './bits.tsx';

export default function Quiz() {
  const q = () => ui.quiz;
  const who = (v: 'any' | Id) => (v === 'any' ? t('quiz.any') : pickName(v));
  return (
    <>
      <SheetHead title={t('app.tab.quiz')} />
      <Show
        when={q().on && q().q}
        fallback={
          <>
            <p>{t('quiz.intro')}</p>
            <Field label={t('quiz.kinds')}>
              <select
                id="quizKinds"
                aria-label={t('quiz.kinds')}
                onChange={e => {
                  const v = e.currentTarget.value as QuizKinds;
                  setUi(u => {
                    u.quiz.kinds = v;
                  });
                }}
              >
                {(['whistle', 'calls', 'both'] as const).map(v => (
                  <option value={v} selected={q().kinds === v}>
                    {t(`quiz.kind.${v}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('quiz.about')}>
              <select
                id="quizWho"
                aria-label={t('quiz.about')}
                onChange={e => {
                  const v = e.currentTarget.value;
                  setUi(u => {
                    u.quiz.who = v;
                  });
                }}
              >
                {(['any', ...VB.IDS] as const).map(v => (
                  <option value={v} selected={q().who === v}>
                    {who(v)}
                  </option>
                ))}
              </select>
            </Field>
            <div class="row">
              <Btn act="quizStart" label={t('quiz.start')} look="primary" onClick={quizStart} />
            </div>
          </>
        }
      >
        <p class="long" id="quizQ">
          {quizAsk(q().q!)}
        </p>
        <Show
          when={q().res}
          fallback={
            <>
              <p class="muted">{t('quiz.how')}</p>
              <p class="muted keys">{t('quiz.keys')}</p>
            </>
          }
        >
          {r => (
            <p class={'note ' + (r().ok ? 'good' : r().legal ? '' : 'bad')} id="quizResult">
              {r().legal ? infoModel(null).text : t('quiz.fault') + ' ' + pairText('fault', r().faults[0])}
            </p>
          )}
        </Show>
        {/* where the puck is, read out as it moves (always in the page, so it is announced) */}
        <div role="status" id="quizPos">
          <Show when={!q().res && q().p}>
            {p => <p class="muted">{t('quiz.pos', { name: nameOf(q().q!.id), net: metres(p()[1]), left: metres(p()[0]) })}</p>}
          </Show>
        </div>
        <p class="muted" id="quizScore">
          {t('quiz.score', { right: q().right, total: q().total })}
        </p>
        <div class="row">
          {q().res ? (
            <Btn act="quizNext" label={t('quiz.next')} look="primary" onClick={quizNext} />
          ) : (
            <Btn act="quizCheck" label={t('quiz.check')} disabled={!q().p} look="primary" onClick={quizCheck} />
          )}
          <Btn act="quizStop" label={t('quiz.stop')} onClick={quizStop} />
        </div>
      </Show>
    </>
  );
}
