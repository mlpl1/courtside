// What the buttons, keys and sheets do. Each action changes the store or the UI state and tells the engine
// whether the rally on screen changed (changeScript) or only its details (refreshScript).
import { snapshot as plain } from 'solid-js';
import VB from '../core.js';
import type { Id, Lang, LogEntry, Scenario } from '../core.js';
import type { SheetName } from './types.ts';
import { store, mutate, save } from './state.ts';
import { editSetup } from './edit.ts';
import { ui, frozen, setUi, isWide, isCallsQuestion } from './uiState.ts';
import { changeScript, resetTimeline, showHint, kick } from './engine.ts';
import { t, nameOf, lang } from './text.ts';
import { LANGS } from './i18n/catalogs.ts';

export function logLine(e: LogEntry): string {
  let s = t(`score.log.${e.code}`, { rot: t('court.rotation', { z: e.rot }), server: nameOf(e.server), us: e.us, them: e.them });
  if (e.libero === 'out') s += ' ' + t('score.log.libOut', { server: nameOf(e.server) });
  if (e.libero === 'in' && e.libFor) s += ' ' + t('score.log.libIn', { mb: nameOf(e.libFor) });
  return s;
}

export function recordRally(weWin: boolean): void {
  const e = mutate(s => VB.rally(s.match, weWin, s.set));
  if (!e) return;
  mutate(s => {
    s.view.scenario = 'start';
  });
  changeScript();
  // the reason for the rotation (or for none) shows under the court
  if (VB.setOver(store.match))
    showHint(t(store.match.us > store.match.them ? 'score.log.setwon' : 'score.log.setlost', { us: e.us, them: e.them }) + ' ' + t('score.set.next'), 8000);
  else showHint(logLine(e), 3600);
}
export function undoRally(): void {
  if (!mutate(s => VB.undo(s.match))) return;
  mutate(s => {
    s.view.scenario = 'start';
  });
  changeScript();
}
export function setStep(step: number): void {
  mutate(s => {
    s.match.step = ((step % 6) + 6) % 6;
  });
  changeScript();
}
export function toggleServe(): void {
  mutate(s => {
    s.match.weServe = !s.match.weServe;
  });
  changeScript();
}
export function chooseScenario(sc: Scenario): void {
  mutate(s => {
    const v = s.view;
    if (sc === 'attack' && v.scenario === 'attack') v.side = ({ R: 'C', C: 'L', L: 'R' } as const)[v.side]; // tapping again moves their attack along the net
    v.scenario = sc;
    v.call = null; // a new attack opens on the plan's call
  });
  changeScript();
}
export function setLang(l: Lang): void {
  mutate(s => {
    s.lang = l;
  });
  save();
  kick();
}
export const toggleLang = (): void => setLang(LANGS[(LANGS.indexOf(lang()) + 1) % LANGS.length]);

/* ---------- sheets ---------- */
export function leaveQuiz(): void {
  setUi(u => {
    u.quiz.on = false;
    u.quiz.q = null;
    u.quiz.p = null;
    u.quiz.res = null;
  });
}
export function showSheet(name: SheetName | null): void {
  const wasQuiz = frozen() && name !== 'quiz';
  const prev = ui.sheet,
    focusInside = !!prev && !!document.getElementById('sheet-' + prev)?.contains(document.activeElement);
  // from one sheet straight to another, neither slides (styles.css); the mark goes once the change is drawn
  const box = prev && name && prev !== name ? document.getElementById('sheets') : null;
  box?.setAttribute('data-swap', '');
  setUi(u => {
    u.sheet = name;
  });
  if (box) requestAnimationFrame(() => requestAnimationFrame(() => box.removeAttribute('data-swap')));
  if (focusInside && name !== prev) document.getElementById('tab-' + prev)?.focus(); // or focus drops to <body> with the hidden sheet
  if (wasQuiz) {
    leaveQuiz();
    changeScript(false);
  }
}
export function closeSheet(): void {
  if (!isWide() && ui.sheet) showSheet(null);
}
export function toggleSheet(name: SheetName): void {
  if (!isWide() && ui.sheet === name) showSheet(null);
  else showSheet(name);
}
export function onWide(wide: boolean): void {
  if (wide && !ui.sheet) showSheet('rally');
  else if (!wide && ui.sheet && !frozen()) showSheet(null);
}

// A destructive button asks to be tapped again within 4 s. One timer for all of them: each tap cancels the last one's,
// so an earlier arm cannot disarm a later one early. Buttons that act on the open plan arm with its id in the name,
// so picking another plan in between leaves the second tap as a first one.
let armTimer: ReturnType<typeof setTimeout> | undefined;
export function armed(name: string): boolean {
  clearTimeout(armTimer);
  if (ui.armed === name) {
    setUi(u => {
      u.armed = null;
    });
    return true;
  }
  setUi(u => {
    u.armed = name;
  });
  armTimer = setTimeout(() => {
    setUi(u => {
      u.armed = null;
    });
  }, 4000);
  return false;
}

/* ---------- quiz ---------- */
export function quizNext(): void {
  const prev = ui.quiz.q ? { ...ui.quiz.q } : null;
  let q = VB.quizQuestion(plain(store), Math.random, ui.quiz.who, ui.quiz.kinds);
  for (let i = 1; i < 6 && VB.sameQuestion(prev, q); i++) q = VB.quizQuestion(plain(store), Math.random, ui.quiz.who, ui.quiz.kinds);
  setUi(u => {
    u.quiz.q = q;
    u.quiz.p = null;
    u.quiz.res = null;
  });
  resetTimeline(isCallsQuestion(q) ? 1 : 0); // stage 1 is the block of their attack
}
export function quizStart(): void {
  setUi(u => {
    u.quiz.on = true;
    u.quiz.right = 0;
    u.quiz.total = 0;
  });
  quizNext();
}
export function quizCheck(): void {
  const q = ui.quiz;
  if (!q.p || !q.q) {
    showHint(t('quiz.place'));
    return;
  }
  const res = VB.quizCheck(plain(store), { ...q.q }, [q.p[0], q.p[1]]);
  setUi(u => {
    u.quiz.res = res;
    u.quiz.total++;
    if (res.ok) u.quiz.right++;
  });
  kick();
}
export function quizStop(): void {
  leaveQuiz();
  changeScript(false);
}

/* ---------- team ---------- */
export function setName(id: Id, raw: string): void {
  const v = VB.cleanName(raw);
  editSetup(s => {
    if (v) s.names[id] = v;
    else delete s.names[id];
  }, 'quiet');
}
export function resetAll(): void {
  const d = VB.defaultStore();
  editSetup(
    s => {
      s.names = {};
      s.set = d.set;
      s.wf = {};
      s.pat = {};
      s.calls = d.calls; // the team's calls go back to the one standard call
      for (const p of s.plans) p.use = {}; // ids are reused: no plan may keep a choice of a call that is gone
      VB.openPlan(s).lanes = {};
      s.view.call = null;
    },
    'rally',
    'plan'
  );
}
