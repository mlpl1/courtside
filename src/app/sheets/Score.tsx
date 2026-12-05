// Score sheet: the log of rallies, a new set, and resetting the match.
import { Show, For } from 'solid-js';
import VB from '../../core.js';
import { store, mutate } from '../state.ts';
import { ui, setUi } from '../uiState.ts';
import { changeScript } from '../engine.ts';
import { t, rotName } from '../text.ts';
import { logLine, armed } from '../actions.ts';
import { SheetHead, Field, Seg, Btn } from './bits.tsx';

export default function Score() {
  const m = () => store.match;
  const inProgress = () => m().us + m().them > 0 && !VB.setOver(m()); // rallies played and the set not over
  const restart = (fn: Parameters<typeof mutate>[0]) => {
    mutate(fn);
    mutate(d => {
      d.view.scenario = 'start';
    });
    changeScript();
  };
  return (
    <>
      <SheetHead title={t('score.rallies')} />
      <p class="muted">{t('score.sets', m().sets)}</p>
      <Show when={m().log.length} fallback={<p class="note">{t('score.empty')}</p>}>
        <ol class="log" id="log">
          <For each={m().log.slice().reverse()}>
            {e => (
              <li class={e.code.indexOf('set') === 0 ? 'end' : undefined}>
                <b>
                  {e.us}-{e.them}
                </b>
                <span>{logLine(e)}</span>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <h3>{t('score.new')}</h3>
      <Field label={t('score.startIn')}>
        <Seg
          act="nsStep"
          values={[0, 1, 2, 3, 4, 5]}
          label={s => rotName(s)}
          on={s => ui.newSet.step === s}
          pick={s =>
            setUi(u => {
              u.newSet.step = s;
            })
          }
        />
      </Field>
      <Field label={t('score.first')}>
        <Seg
          act="nsServe"
          values={['us', 'them'] as const}
          label={v => t(`score.${v}`)}
          on={v => ui.newSet.weServe === (v === 'us')}
          pick={v =>
            setUi(u => {
              u.newSet.weServe = v === 'us';
            })
          }
        />
      </Field>
      <Field label={t('score.to')}>
        <Seg
          act="nsTarget"
          values={[25, 15]}
          label={n => String(n)}
          on={n => ui.newSet.target === n}
          pick={n =>
            setUi(u => {
              u.newSet.target = n;
            })
          }
        />
      </Field>
      <div class="row">
        <Btn
          act="newSet"
          label={ui.armed === 'newSet' ? t('app.confirm') : t('score.start')}
          look="primary"
          onClick={() => {
            if (inProgress() && !armed('newSet')) return; // a set in progress has no undo once replaced: ask first
            const o = { ...ui.newSet };
            restart(d => {
              VB.newSet(d.match, o);
            });
          }}
        />
        <Btn
          act="resetMatch"
          label={ui.armed === 'resetMatch' ? t('app.confirm') : t('score.reset')}
          look="danger"
          onClick={() => {
            if (armed('resetMatch'))
              restart(d => {
                d.match = VB.newMatch({});
              });
          }}
        />
      </div>
    </>
  );
}
