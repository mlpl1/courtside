// Team sheet: names, libero, serve rule, game plans, sharing and loading a setup code, reset. In player view (a team
// link's plans, view only): the plans to switch between, who you are, loading a code and leaving player view.
import { For, Show, createMemo, createSignal } from 'solid-js';
import VB from '../../core.js';
import type { Id, ServeMode } from '../../core.js';
import { store, storageOk } from '../state.ts';
import { editSetup, viewChange, today } from '../edit.ts';
import { ui, setUi } from '../uiState.ts';
import { t, code, pickName, planName, callName, callNameOf, dayText } from '../text.ts';
import { setName, resetAll, armed } from '../actions.ts';
import { doImport } from '../hash.ts';
import { SheetHead, Field, FIELD, FIELD_LABEL, Seg, Btn, Toggle, syncValue } from './bits.tsx';

const MODES: ServeMode[] = ['free', 'order', 'old'];

// the role colours of the name tags, as on the pucks
const TAG: Record<string, string> = {
  S: 'bg-r-s text-r-s-ink',
  OH: 'bg-r-oh text-r-oh-ink',
  MB: 'bg-r-mb text-r-mb-ink',
  OPP: 'bg-r-opp text-r-opp-ink',
  L: 'bg-r-l text-r-l-ink'
};

// who uses this device: a view choice, so it stays open in player view
function Me() {
  return (
    <>
      <Field label={t('team.me.title')}>
        <select
          id="meWho"
          aria-label={t('team.me.title')}
          aria-describedby="meNote"
          onChange={e => {
            const v = e.currentTarget.value as Id | '';
            viewChange(d => {
              d.me = v || null;
            }, 'quiet');
            setUi(u => {
              u.quiz.who = v || 'any';
            });
          }}
        >
          <option value="" selected={!store.me}>
            {t('team.me.none')}
          </option>
          {VB.IDS.map(id => (
            <option value={id} selected={store.me === id}>
              {pickName(id)}
            </option>
          ))}
        </select>
      </Field>
      <p class="muted" id="meNote">
        {t('team.me.note')}
      </p>
    </>
  );
}

// The team's block calls, editor only (player view switches calls with the Rally sheet's chips and reads the notes
// there). Everything here is about the call on screen: the plan's call for the side, or the one picked.
function Calls() {
  const shown = () => VB.shownCall(store, store.view.side, store.view.call);
  const full = () => store.calls.length >= VB.CALLS_MAX;
  // what it is called while it has no name of its own ("Standard defence", "Call 3")
  const unnamed = () =>
    callName(
      { ...shown(), name: '' },
      store.calls.findIndex(c => c.id === shown().id)
    );
  return (
    <>
      <h3>{t('team.calls.title')}</h3>
      <Field label={t('rally.call')}>
        <select
          id="callPick"
          aria-label={t('rally.call')}
          onChange={e => {
            const id = e.currentTarget.value;
            viewChange(d => {
              d.view.call = id === VB.planCall(d, d.view.side).id ? null : id; // the plan's call is never a pick of its own
              d.view.scenario = 'attack'; // their attack, against the call just picked: the next drag edits that one
            }, 'rally');
          }}
        >
          <For each={store.calls}>
            {c => (
              <option value={c.id} selected={c.id === shown().id}>
                {callNameOf(c.id) + (c.id === VB.planCall(store, store.view.side).id ? ' · ' + t('rally.callPlan') : '')}
              </option>
            )}
          </For>
        </select>
      </Field>
      <Field label={t('team.calls.name')}>
        <input
          ref={e => syncValue(e, () => shown().name)}
          type="text"
          id="callNameInput"
          maxlength={VB.PLAN_NAME_MAX}
          autocomplete="off"
          spellcheck={false}
          placeholder={unnamed()}
          aria-label={t('team.calls.name')}
          onInput={e => {
            const v = e.currentTarget.value,
              id = shown().id;
            editSetup(d => VB.renameCall(d, id, v), 'quiet', 'call');
          }}
        />
      </Field>
      <Field label={t('team.calls.note')}>
        <textarea
          ref={e => syncValue(e, () => shown().note)}
          id="callNoteInput"
          rows="2"
          maxlength={VB.CALL_NOTE_MAX}
          placeholder={t('team.calls.notePlaceholder')}
          aria-label={t('team.calls.note')}
          onInput={e => {
            const v = e.currentTarget.value,
              id = shown().id;
            editSetup(d => VB.setCallNote(d, id, v), 'quiet', 'call');
          }}
        ></textarea>
      </Field>
      <div class="row">
        <Btn
          act="newCall"
          label={t('team.calls.add')}
          disabled={full()}
          onClick={() =>
            editSetup(d => {
              // the new call goes on screen in their attack (a rally start shows no defence), so the next drag edits it
              if (VB.addCall(d, VB.nextCallName(d, t('team.calls.base')), today())) d.view.scenario = 'attack';
            }, 'rally')
          }
        />
        <Btn
          act="removeCall"
          label={ui.armed === 'removeCall:' + shown().id ? t('app.confirm') : t('team.calls.remove')}
          look="danger"
          disabled={store.calls.length < 2}
          onClick={() => {
            const id = shown().id; // the confirm belongs to this call: picking another one asks again
            if (armed('removeCall:' + id)) editSetup(d => VB.removeCall(d, id), 'rally'); // plans that used it get the first call
          }}
        />
      </div>
      <Show when={full()}>
        <p class="muted" id="callsFull">
          {t('team.calls.full')}
        </p>
      </Show>
    </>
  );
}

export default function Team() {
  const open = () => VB.openPlan(store);
  const shareCode = createMemo(() => VB.encodeSetup(store, today()));
  const [note, setNote] = createSignal<string | null>(null);
  let shareBox!: HTMLTextAreaElement;
  const copy = () => {
    const done = (ok: boolean) => {
      setNote(t(ok ? 'team.copied' : 'team.copyFail'));
      if (!ok) {
        shareBox.focus();
        shareBox.select();
      }
    };
    try {
      navigator.clipboard.writeText(shareCode()).then(
        () => done(true),
        () => done(false)
      );
    } catch {
      done(false);
    }
  };
  const link = () => {
    const text = shareCode();
    setUi(u => {
      u.hashSeen = text;
    });
    try {
      location.hash = text;
    } catch {
      /* the code can still be copied */
    }
    setNote(t('team.linked'));
  };
  // the link for the team: a view-only copy of the plans, shared today. Where the clipboard refuses, the page address carries it.
  const teamLink = () => {
    const code = VB.encodeSetup(store, today(), true);
    const fail = () => {
      setUi(u => {
        u.hashSeen = code;
      });
      try {
        location.hash = code;
      } catch {
        /* nothing more to try */
      }
      setNote(t('team.player.copyFail'));
    };
    try {
      navigator.clipboard.writeText(location.href.split('#')[0] + '#' + code).then(() => setNote(t('team.player.copied')), fail);
    } catch {
      fail();
    }
  };
  const read = () =>
    setUi(u => {
      u.imp.res = VB.decodeSetup(u.imp.text);
      u.imp.done = false;
    });
  const imp = () => ui.imp.res;
  const okImport = () => {
    const r = imp();
    return r?.ok ? r : null;
  };

  return (
    <>
      <SheetHead title={t('team.players')} />
      <Show when={store.player}>
        <div class="note" id="playerNote">
          <p>{t('team.player.mode')}</p>
          <Show when={store.from > 0}>
            <p>{t('team.player.from', { date: dayText(store.from) })}</p>
          </Show>
        </div>
      </Show>
      <Show when={!store.player}>
        <div class="mt-2.5 grid grid-cols-2 gap-2">
          {VB.IDS.map(id => (
            <label class="flex min-w-0 items-center gap-2">
              <span
                class={`grid h-7.5 w-10.5 flex-none place-items-center rounded-full border-[1.5px] border-puck-rim font-bold text-sm ${TAG[VB.roleOfId(id)]}`}
              >
                {code(id)}
              </span>
              <input
                ref={e => syncValue(e, () => store.names[id] || '')}
                type="text"
                id={'name-' + id}
                data-name={id}
                maxlength={VB.NAME_MAX}
                autocomplete="off"
                autocapitalize="words"
                spellcheck={false}
                placeholder={t(`player.role.${id}`)}
                aria-label={t('team.nameFor', { role: t(`player.role.${id}`) })}
                onInput={e => setName(id, e.currentTarget.value)}
              />
            </label>
          ))}
        </div>
        <Me />
        <div class="row">
          <Toggle
            act="libero"
            label={t('team.libero')}
            on={store.set.libero}
            onClick={() => {
              editSetup(d => {
                d.set.libero = !d.set.libero;
              }, 'rally');
            }}
          />
        </div>
        <Field label={t('team.liberoZone')}>
          <Seg
            act="libZone"
            values={[5, 6] as const}
            label={z => t(`team.z${z}`)}
            on={z => store.set.liberoZone === z}
            pick={z => {
              editSetup(d => {
                d.set.liberoZone = z;
              }, 'details');
            }}
          />
        </Field>
        <div class={FIELD} role="radiogroup" aria-label={t('team.serve.title')}>
          <span class={FIELD_LABEL}>{t('team.serve.title')}</span>
          {MODES.map(mo => (
            <label class="flex min-h-11 items-start gap-2.5 py-[9px] text-base">
              <input
                class="m-0 size-5.5 flex-none accent-ink"
                type="radio"
                name="serveMode"
                id={'serve-' + mo}
                value={mo}
                checked={store.set.serveMode === mo}
                onChange={() => {
                  editSetup(d => {
                    d.set.serveMode = mo;
                  }, 'rally');
                }}
              />
              <span>{t(`team.serve.${mo}`)}</span>
            </label>
          ))}
        </div>
      </Show>
      <h3>{t('team.plans.title')}</h3>
      <Field label={t('team.plans.pick')}>
        <select
          id="planPick"
          aria-label={t('team.plans.pick')}
          onChange={e => {
            const id = e.currentTarget.value;
            viewChange(d => {
              if (VB.choosePlan(d, id)) d.view.call = null; // the new plan opens on its own call
            }, 'details');
          }}
        >
          <For each={store.plans}>
            {p => (
              <option value={p.id} selected={p.id === open().id}>
                {planName(p)}
              </option>
            )}
          </For>
        </select>
      </Field>
      <Show when={!store.player}>
        <Field label={t('team.plans.name')}>
          <input
            ref={e => syncValue(e, () => open().name)}
            type="text"
            id="planNameInput"
            maxlength={VB.PLAN_NAME_MAX}
            autocomplete="off"
            spellcheck={false}
            placeholder={t('team.plans.unnamed')}
            aria-label={t('team.plans.name')}
            onInput={e => {
              const v = e.currentTarget.value,
                id = open().id;
              editSetup(d => VB.renamePlan(d, id, v), 'quiet', 'plan');
            }}
          />
        </Field>
      </Show>
      <Show when={open().at > 0}>
        <p class="muted" id="planChanged">
          {t('team.plans.changed', { date: dayText(open().at) })}
        </p>
      </Show>
      <Show when={!store.player}>
        <div class="row">
          <Btn
            act="addPlan"
            label={t('team.plans.add')}
            onClick={() => {
              const name = VB.nextPlanName(store, planName(open()));
              editSetup(d => VB.addPlan(d, name, today()), 'details');
            }}
          />
          <Btn
            act="removePlan"
            label={ui.armed === 'removePlan:' + open().id ? t('app.confirm') : t('team.plans.remove')}
            look="danger"
            disabled={store.plans.length < 2}
            onClick={() => {
              if (!armed('removePlan:' + open().id)) return;
              const id = open().id;
              editSetup(d => VB.removePlan(d, id), 'details');
            }}
          />
        </div>
        <Calls />
      </Show>
      <Show when={store.player}>
        <Me />
      </Show>
      <Show when={!store.player}>
        <h3>{t('team.share')}</h3>
        <p class="muted">{t('team.shareText')}</p>
        <div class={FIELD}>
          <textarea
            ref={e => {
              shareBox = e;
            }}
            id="shareCode"
            readonly
            rows="3"
            aria-label={t('team.share')}
            value={shareCode()}
          ></textarea>
        </div>
        <div class="row">
          <Btn act="copy" label={t('team.copy')} look="primary" onClick={copy} />
          <Btn act="link" label={t('team.link')} onClick={link} />
        </div>
        <p class="muted" id="teamLinkText">
          {t('team.player.teamLinkText')}
        </p>
        <div class="row">
          <Btn act="teamLink" label={t('team.player.teamLink')} onClick={teamLink} />
        </div>
      </Show>
      {/* status regions are always in the page, so screen readers announce what appears in them */}
      <div role="status">
        <Show when={note()}>
          <p class="note" id="shareNote">
            {note()}
          </p>
        </Show>
      </div>
      <h3>{t('team.load')}</h3>
      <div class={FIELD}>
        <textarea
          ref={e => syncValue(e, () => ui.imp.text)}
          id="importText"
          rows="3"
          placeholder={t('team.paste')}
          aria-label={t('team.paste')}
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          onInput={e => {
            const v = e.currentTarget.value;
            setUi(u => {
              u.imp.text = v;
            });
          }}
        ></textarea>
      </div>
      <div class="row">
        <Btn act="read" label={t('team.loadBtn')} onClick={read} />
      </div>
      <div role="status">
        <Show when={imp()} keyed>
          {res => (
            <p class={res.ok ? 'note' : 'note bad'} id="importPreview">
              {res.ok ? t('team.preview', VB.setupSummary(res.setup)) : t(`team.error.${res.error}`)}
            </p>
          )}
        </Show>
        <Show when={ui.imp.done}>
          <p class="note good" id="importDone">
            {t('team.loaded')}
          </p>
        </Show>
      </div>
      <Show when={okImport()} keyed>
        {res => (
          <div class="row">
            <Btn act="replace" label={t('team.replace')} look="primary" onClick={() => doImport(res.setup)} />
            <Btn
              act="cancelImport"
              label={t('app.cancel')}
              onClick={() =>
                setUi(u => {
                  u.imp = { text: '', res: null, done: false };
                })
              }
            />
          </div>
        )}
      </Show>
      <Show when={!storageOk()}>
        <p class="note bad">{t('team.storeOff')}</p>
      </Show>
      <Show
        when={!store.player}
        fallback={
          <>
            <div class="row">
              <Btn
                act="leavePlayer"
                label={ui.armed === 'leavePlayer' ? t('app.confirm') : t('team.player.leave')}
                onClick={() => {
                  if (!armed('leavePlayer')) return;
                  viewChange(d => {
                    d.player = false;
                  }, 'quiet');
                }}
              />
            </div>
            <p class="muted" id="leaveNote">
              {t('team.player.leaveNote')}
            </p>
          </>
        }
      >
        <div class="row">
          <Btn
            act="resetAll"
            label={ui.armed === 'resetAll:' + open().id ? t('app.confirm') : t('team.resetAll')}
            look="danger"
            onClick={() => {
              if (armed('resetAll:' + open().id)) resetAll();
            }}
          />
        </div>
      </Show>
    </>
  );
}
