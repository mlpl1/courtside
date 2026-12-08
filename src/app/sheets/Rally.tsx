// Rally sheet: the full text of the stage on screen, who receives, who gets the set, attack lanes, resets.
import { Show, For } from 'solid-js';
import VB from '../../core.js';
import type { Id, Role, LaneCode, Side } from '../../core.js';
import { store, mutate } from '../state.ts';
import { script, stage, refreshScript } from '../engine.ts';
import { editSetup, viewChange, canEdit } from '../edit.ts';
import { t, code, nameOf, rotName, stageTitle, stageText, callNameOf, planName } from '../text.ts';
import { SheetHead, Field, Seg, Chips, Btn, Toggle } from './bits.tsx';

const SIDES: Side[] = ['R', 'C', 'L'];

export default function Rally() {
  const cur = script;
  const st = () => cur().stages[Math.min(stage(), cur().stages.length - 1)].id;
  const hasAttack = () => !!cur().hitter;
  const attackers = () => VB.attackers(cur().L);
  const atkOf = (role: Role) => attackers().find(a => a.role === role);
  const roles = () => attackers().map(a => a.role);
  const setToRoles = () => roles().filter(r => cur().lanes[r] !== '-');
  const receivers = () => cur().L.court.filter(c => c !== 'S');
  const shown = () => store.calls.find(c => c.id === cur().call);
  const edit = (fn: Parameters<typeof mutate>[0]) => {
    mutate(fn);
    refreshScript();
  };

  return (
    <>
      <SheetHead title={stageTitle(cur(), st())} />
      <p class="long" id="rallyText">
        {stageText(cur(), st())}
      </p>
      <Show when={cur().scenario === 'attack'}>
        <Field label={t('rally.from')}>
          <Seg
            act="side"
            values={SIDES}
            label={s => t(`rally.side.${s}`)}
            on={s => cur().side === s}
            pick={s =>
              edit(d => {
                d.view.side = s;
                d.view.call = null; // another attack opens on the plan's call
              })
            }
          />
        </Field>
        <Field label={t('rally.call')}>
          <Chips
            act="call"
            values={store.calls.map(c => c.id)}
            label={id => callNameOf(id) + (id === cur().planCall ? ' · ' + t('rally.callPlan') : '')} // the plan's mark is a word, not a colour
            on={id => cur().call === id}
            pick={id =>
              edit(d => {
                d.view.call = id === cur().planCall ? null : id; // the plan's call is never a pick of its own
              })
            }
          />
        </Field>
        <Show when={shown()?.note}>
          <p class="muted" id="callNote">
            {shown()!.note}
          </p>
        </Show>
        <Show when={canEdit() && cur().call !== cur().planCall}>
          <div class="row">
            <Btn
              act="useCall"
              label={t('rally.useCall', { side: t(`rally.side.${cur().side}`), plan: planName(VB.openPlan(store)) })}
              onClick={() => {
                const side = cur().side,
                  id = cur().call;
                editSetup(
                  d => {
                    VB.useCall(d, side, id);
                    d.view.call = null;
                  },
                  'details',
                  'plan'
                );
              }}
            />
          </div>
        </Show>
      </Show>
      <Show when={cur().scenario === 'start' && !cur().L.weServe}>
        <Field label={t('rally.serveTo')}>
          <Chips
            act="passer"
            values={receivers()}
            label={c => nameOf(c)}
            on={c => cur().passer === c}
            pick={c =>
              edit(d => {
                d.view.passer = c;
              })
            }
          />
        </Field>
      </Show>
      <Show when={hasAttack()}>
        <Field label={t('rally.setTo')}>
          <Chips
            act="setTo"
            values={setToRoles()}
            label={r => nameOf(atkOf(r)!.id) + ', ' + t(`rally.lane.${cur().lanes[r]}`)}
            on={r => cur().hitterRole === r}
            pick={r =>
              edit(d => {
                d.view.setTo = r;
              })
            }
          />
        </Field>
        <Show when={canEdit()}>
          <h3>{t('rally.lanes', { rot: rotName(cur().L.step) })}</h3>
          <p class="muted">{t(`rally.ctx.${cur().ctx}`)}</p>
          <For each={roles()}>
            {role => {
              const a = () => atkOf(role)!;
              const label = () => {
                const id: Id = a().id;
                return store.names[id] ? store.names[id] + ' (' + code(id) + ')' : t(`player.role.${id}`);
              };
              return (
                <Field label={label()}>
                  <Seg
                    act="lane"
                    values={a().front ? VB.FRONT_LANES : VB.BACK_LANES}
                    dv={l => role + ':' + l}
                    label={l => t(`rally.lane.${l}`)}
                    on={l => cur().lanes[role] === l}
                    pick={(l: LaneCode) => {
                      const L = cur().L,
                        ctx = cur().ctx;
                      editSetup(d => VB.setLane(d, L, ctx, role, l), 'details', 'plan');
                    }}
                  />
                </Field>
              );
            }}
          </For>
        </Show>
      </Show>
      <div class="row">
        <Toggle
          act="lines"
          label={t('rally.lines')}
          on={store.set.lines}
          onClick={() => {
            viewChange(d => {
              d.set.lines = !d.set.lines;
            }, 'quiet');
          }}
        />
      </div>
      <Show when={canEdit()}>
        <div class="row">
          <Btn
            act="resetW"
            label={t('rally.resetW')}
            disabled={!(cur().scenario === 'start' && VB.hasWhistle(store, cur().L.step, cur().L.weServe))}
            onClick={() => {
              const L = cur().L;
              editSetup(d => VB.resetWhistle(d, L.step, L.weServe), 'details');
            }}
          />
          <Btn
            act="resetP"
            label={t('rally.resetP')}
            disabled={!VB.hasOwnSpots(store, cur().scenario === 'attack')}
            onClick={() => {
              const withCall = cur().scenario === 'attack'; // their attack on screen: the call on screen's spots too
              editSetup(d => VB.resetAnchors(d, undefined, withCall), 'details', 'plan');
            }}
          />
          <Show when={hasAttack()}>
            <Btn
              act="resetL"
              label={t('rally.resetL')}
              disabled={!VB.hasOwnLanes(store, cur().L, cur().ctx)}
              onClick={() => {
                const L = cur().L,
                  ctx = cur().ctx;
                editSetup(d => VB.resetLanes(d, L, ctx), 'details', 'plan');
              }}
            />
          </Show>
        </div>
      </Show>
    </>
  );
}
