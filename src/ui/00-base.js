/* State, storage, language. Everything in the ui/ files shares one function scope (see build.js). */
const LS_KEY = 'vrb3';
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 900px), (min-width: 700px) and (max-height: 600px)');     // two-column layout, as in styles.css

let store = VB.defaultStore();
let storageOk = true;
let cur = null;                         // the rally script on screen
const ui = {
  t: 0,                                 // position on the timeline: stage index, fractional while moving
  play: null, tween: null, morph: null, drag: null, raf: 0,
  ver: 0,                               // bumped whenever the script is rebuilt
  sheet: null,
  scale: 0.35, R: 55, hitR: 80,         // px per court cm, puck radius and touch radius in cm
  hint: null, hintUntil: 0,             // a short note shown in place of the stage text
  quiz: { on: false, who: 'any', q: null, p: null, res: null, right: 0, total: 0 },
  pending: null                         // a setup found in the page address, waiting for the user's decision
};

function loadStore(snapshot) {
  let raw = null;
  try { raw = localStorage.getItem(LS_KEY); } catch (e) { storageOk = false; }
  let data = null;
  if (raw) { try { data = JSON.parse(raw); } catch (e) { data = null; } }
  if (snapshot && typeof snapshot === 'object' && snapshot.v === 1) data = snapshot;      // hot reload keeps the live state
  store = VB.sanitizeStore(data);
  if (storageOk) { try { localStorage.setItem(LS_KEY + ':probe', '1'); localStorage.removeItem(LS_KEY + ':probe'); } catch (e) { storageOk = false; } }
}
let saveTimer = 0;
function saveNow() {
  clearTimeout(saveTimer);
  if (!storageOk) return;
  try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) { storageOk = false; }
}
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 200); }

/* ---------- language ---------- */
const lang = () => store.lang || ((navigator.language || 'en').toLowerCase().indexOf('it') === 0 ? 'it' : 'en');
const t = (key, params) => VB.t(lang(), key, params);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const code = id => t('code.' + id);
const nameOf = id => store.names[id] || code(id);                 // how a player is called in sentences
const rotName = step => t('rot', { z: VB.ROT_ZONES[VB.normStep(step)] });
const phaseName = weServe => t(weServe ? 'phase.serve' : 'phase.recv');
function listOf(items) {
  try { return new Intl.ListFormat(lang() === 'it' ? 'it' : 'en-GB', { style: 'long', type: 'conjunction' }).format(items); }
  catch (e) { return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' ' + t('list.and') + ' ' + items[items.length - 1]; }
}
const metres = v => v.toLocaleString(lang() === 'it' ? 'it-IT' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- which rally is on screen ---------- */
function view() {
  const q = ui.quiz;
  if (q.on && q.q) return { step: q.q.step, weServe: q.q.weServe, scenario: 'start' };
  const m = store.match, v = store.view;
  return { step: m.step, weServe: m.weServe, scenario: v.scenario, side: v.side, setTo: v.setTo, passer: v.passer };
}
function rebuild() { cur = VB.buildScript(store, view()); ui.ver++; }
const lastStage = () => cur.stages.length - 1;
const stageNow = () => Math.max(0, Math.min(lastStage(), Math.round(ui.t)));
const atWhistle = () => cur.checkStage === 0 && ui.t < 0.02;

function toast(text, ms) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('on'), ms || 2600);
}
