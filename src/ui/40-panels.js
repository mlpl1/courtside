/* Controls under the court, the tab bar and the five sheets (Rally, Score, Team, Quiz, Rules). */
const SHEETS = ['rally', 'score', 'team', 'quiz', 'rules'];
ui.newSet = { step: 0, weServe: true, target: 25 };
ui.imp = { text: '', res: null, done: false };
ui.armed = null;
ui.hashSeen = null;
ui.shown = '';

function buildControls() {
  $('nav').innerHTML = SHEETS.map(s => `<button class="tab" id="tab-${s}" data-sheet="${s}" aria-expanded="false" aria-controls="sheet-${s}"></button>`).join('') + '<button class="lang" id="langBtn"></button>';
  $('scen').innerHTML = ['start', 'attack', 'free'].map(s => `<button data-scen="${s}" aria-pressed="false"></button>`).join('');
  $('rots').innerHTML = [0, 1, 2, 3, 4, 5].map(s => `<button data-step="${s}" aria-pressed="false"></button>`).join('');
}

const field = (label, inner) => `<div class="field"><span class="flabel">${esc(label)}</span>${inner}</div>`;
const seg = items => `<div class="seg">${items.map(i => `<button data-act="${i.act}" data-v="${esc(i.v)}" aria-pressed="${!!i.on}">${esc(i.label)}</button>`).join('')}</div>`;
const chips = items => `<div class="chips">${items.map(i => `<button class="chip" data-act="${i.act}" data-v="${esc(i.v)}" aria-pressed="${!!i.on}">${esc(i.label)}</button>`).join('')}</div>`;
const btn = (act, label, disabled, cls) => `<button class="btn ${cls || ''}" data-act="${act}"${disabled ? ' disabled' : ''}>${esc(label)}</button>`;
const toggle = (act, label, on) => `<button class="tog" data-act="${act}" aria-pressed="${!!on}"><span class="sw"></span><span>${esc(label)}</span></button>`;
const sheetHead = title => `<div class="sheet-head"><h2>${esc(title)}</h2><button class="x" data-act="close" aria-label="${esc(t('close'))}">&times;</button></div>`;
const SIDE_ZONE = { R: 4, C: 3, L: 2 };

function renderControls() {
  const m = store.match, over = VB.setOver(m);
  document.documentElement.lang = lang();
  $('appTitle').textContent = t('title');
  $('appSub').textContent = rotName(m.step) + ', ' + phaseName(m.weServe);
  $('app').classList.toggle('is-quiz', ui.quiz.on);

  $('lblUs').textContent = t('us'); $('lblThem').textContent = t('them');
  $('scoreUs').textContent = m.us; $('scoreThem').textContent = m.them;
  $('btnUs').setAttribute('aria-label', t('aria.usWon')); $('btnThem').setAttribute('aria-label', t('aria.themWon'));
  $('btnUs').disabled = over; $('btnThem').disabled = over;
  $('btnUndo').disabled = !m.hist.length; $('btnUndo').setAttribute('aria-label', t('aria.undo'));
  const sw = $('serveSwitch'), who = t(m.weServe ? 'serve.us' : 'serve.them');
  sw.setAttribute('aria-checked', m.weServe); sw.setAttribute('aria-label', t('aria.serveSwitch') + ': ' + who);
  $('serveCap').textContent = over ? t(m.us > m.them ? 'set.won' : 'set.lost') : who;

  $('rots').setAttribute('aria-label', t('aria.rots'));
  for (const b of $('rots').children) {
    const s = +b.dataset.step;
    b.textContent = rotName(s);
    b.setAttribute('aria-pressed', s === m.step);
    b.setAttribute('aria-label', t('aria.rot', { rot: rotName(s), server: nameOf(VB.lineup(s, true, store.set).server) }));
  }
  $('scen').setAttribute('aria-label', t('aria.scen'));
  for (const b of $('scen').children) {
    const s = b.dataset.scen, on = store.view.scenario === s;
    b.setAttribute('aria-pressed', on);
    b.textContent = t('scen.' + s);
    if (s === 'attack' && on) {
      const tag = document.createElement('span');
      tag.className = 'zone-tag';
      tag.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5a7 7 0 106.3 4M12 5l3.5-3M12 5l3.5 3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' + SIDE_ZONE[store.view.side];
      b.appendChild(tag);
      b.setAttribute('aria-label', t('scen.attack') + ', ' + t('side.' + store.view.side) + '. ' + t('aria.cycle'));
    } else b.removeAttribute('aria-label');
  }
  $('btnPrev').setAttribute('aria-label', t('aria.prev')); $('btnNext').setAttribute('aria-label', t('aria.next'));
  $('btnPlay').setAttribute('aria-label', t(ui.play ? 'aria.pause' : 'aria.play'));
  const scrub = $('scrub');
  scrub.max = lastStage(); scrub.setAttribute('aria-label', t('aria.scrub'));
  for (const s of SHEETS) $('tab-' + s).textContent = t('tab.' + s);
  $('langBtn').textContent = lang().toUpperCase();
  $('langBtn').setAttribute('aria-label', t('lang.label') + ': ' + t('lang.' + lang()));
}

/* ---------- sheets ---------- */
function rallyHtml() {
  const L = cur.L, st = cur.stages[stageNow()].id, hasAttack = !!cur.hitter;
  let h = sheetHead(stageTitle(st)) + `<p class="long" id="rallyText">${esc(stageText(st))}</p>`;
  if (cur.scenario === 'attack') h += field(t('rally.from'), seg(['R', 'C', 'L'].map(s => ({ act: 'side', v: s, label: t('side.' + s), on: cur.side === s }))));
  if (cur.scenario === 'start' && !L.weServe) h += field(t('rally.serveTo'), chips(L.court.filter(c => c !== 'S').map(c => ({ act: 'passer', v: c, label: nameOf(c), on: cur.passer === c }))));
  if (hasAttack) {
    const atk = VB.attackers(L);
    h += field(t('rally.setTo'), chips(atk.filter(a => cur.lanes[a.role] !== '-').map(a => ({ act: 'setTo', v: a.role, label: nameOf(a.id) + ', ' + t('lane.' + cur.lanes[a.role]), on: cur.hitterRole === a.role }))));
    h += `<h3>${esc(t('rally.lanes', { rot: rotName(L.step) }))}</h3><p class="muted">${esc(t('rally.ctx.' + cur.ctx))}</p>`;
    for (const a of atk) h += field(store.names[a.id] ? store.names[a.id] + ' (' + code(a.id) + ')' : t('role.' + a.id), seg((a.front ? VB.FRONT_LANES : VB.BACK_LANES).map(l => ({ act: 'lane', v: a.role + ':' + l, label: t('lane.' + l), on: cur.lanes[a.role] === l }))));
  }
  h += `<div class="row">${toggle('lines', t('rally.lines'), store.set.lines)}</div><div class="row">`;
  h += btn('resetW', t('rally.resetW'), !(cur.scenario === 'start' && VB.hasWhistle(store, L.step, L.weServe)));
  h += btn('resetP', t('rally.resetP'), !Object.keys(store.pat).length);
  if (hasAttack) h += btn('resetL', t('rally.resetL'), !store.lanes[L.step + cur.ctx]);
  return h + '</div>';
}

function logLine(e) {
  let s = t('log.' + e.code, { rot: t('rot', { z: e.rot }), server: nameOf(e.server), us: e.us, them: e.them });
  if (e.libero === 'out') s += ' ' + t('log.libOut', { server: nameOf(e.server) });
  if (e.libero === 'in' && e.libFor) s += ' ' + t('log.libIn', { mb: nameOf(e.libFor) });
  return s;
}
function scoreHtml() {
  const m = store.match, ns = ui.newSet;
  let h = sheetHead(t('score.log')) + `<p class="muted">${esc(t('score.sets', m.sets))}</p>`;
  if (!m.log.length) h += `<p class="note">${esc(t('score.empty'))}</p>`;
  else h += `<ol class="log" id="log">${m.log.slice().reverse().map(e => `<li${e.code.indexOf('set') === 0 ? ' class="end"' : ''}><b>${e.us}-${e.them}</b><span>${esc(logLine(e))}</span></li>`).join('')}</ol>`;
  h += `<h3>${esc(t('score.new'))}</h3>`;
  h += field(t('score.startIn'), seg([0, 1, 2, 3, 4, 5].map(s => ({ act: 'nsStep', v: s, label: rotName(s), on: ns.step === s }))));
  h += field(t('score.first'), seg([{ act: 'nsServe', v: 'us', label: t('us'), on: ns.weServe }, { act: 'nsServe', v: 'them', label: t('them'), on: !ns.weServe }]));
  h += field(t('score.to'), seg([25, 15].map(n => ({ act: 'nsTarget', v: n, label: String(n), on: ns.target === n }))));
  return h + `<div class="row">${btn('newSet', t('score.start'), false, 'primary')}${btn('resetMatch', ui.armed === 'resetMatch' ? t('confirm.again') : t('score.reset'), false, 'danger')}</div>`;
}

function teamHtml() {
  let h = sheetHead(t('team.players')) + '<div class="names">';
  for (const id of VB.IDS) {
    h += `<label><span class="tag" data-role="${VB.roleOfId(id)}">${esc(code(id))}</span><input type="text" id="name-${id}" data-name="${id}" maxlength="${VB.NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="${esc(t('role.' + id))}" aria-label="${esc(t('team.nameFor', { role: t('role.' + id) }))}" value="${esc(store.names[id] || '')}"></label>`;
  }
  h += `</div><div class="row">${toggle('libero', t('team.libero'), store.set.libero)}</div>`;
  h += field(t('team.liberoZone'), seg([5, 6].map(z => ({ act: 'libZone', v: z, label: t('team.z' + z), on: store.set.liberoZone === z }))));
  h += `<div class="field" role="radiogroup" aria-label="${esc(t('team.serve'))}"><span class="flabel">${esc(t('team.serve'))}</span>`;
  for (const mo of ['free', 'order', 'old']) h += `<label class="radio"><input type="radio" name="serveMode" id="serve-${mo}" value="${mo}"${store.set.serveMode === mo ? ' checked' : ''}><span>${esc(t('team.serve.' + mo))}</span></label>`;
  h += `</div><h3>${esc(t('team.share'))}</h3><p class="muted">${esc(t('team.shareText'))}</p>`;
  h += `<div class="field"><textarea id="shareCode" readonly rows="3" aria-label="${esc(t('team.share'))}">${esc(VB.encodeSetup(store))}</textarea></div>`;
  h += `<div class="row">${btn('copy', t('team.copy'), false, 'primary')}${btn('link', t('team.link'))}</div><p class="note" id="shareNote" hidden></p>`;
  h += `<h3>${esc(t('team.load'))}</h3><div class="field"><textarea id="importText" rows="3" placeholder="${esc(t('team.paste'))}" aria-label="${esc(t('team.paste'))}" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(ui.imp.text)}</textarea></div>`;
  h += `<div class="row">${btn('read', t('team.loadBtn'))}</div>`;
  if (ui.imp.res && ui.imp.res.ok) h += `<p class="note" id="importPreview">${esc(t('team.preview', VB.setupSummary(ui.imp.res.setup)))}</p><div class="row">${btn('replace', t('team.replace'), false, 'primary')}${btn('cancelImport', t('cancel'))}</div>`;
  else if (ui.imp.res) h += `<p class="note bad" id="importPreview">${esc(t('err.' + ui.imp.res.error))}</p>`;
  if (ui.imp.done) h += `<p class="note good" id="importDone">${esc(t('team.loaded'))}</p>`;
  if (!storageOk) h += `<p class="note bad">${esc(t('store.off'))}</p>`;
  return h + `<div class="row">${btn('resetAll', ui.armed === 'resetAll' ? t('confirm.again') : t('team.resetAll'), false, 'danger')}</div>`;
}

function quizHtml() {
  const q = ui.quiz;
  let h = sheetHead(t('tab.quiz'));
  if (!q.on) {
    const opt = v => `<option value="${v}"${q.who === v ? ' selected' : ''}>${esc(v === 'any' ? t('quiz.any') : store.names[v] ? store.names[v] + ' (' + code(v) + ')' : t('role.' + v))}</option>`;
    h += `<p>${esc(t('quiz.intro'))}</p>` + field(t('quiz.about'), `<select id="quizWho" aria-label="${esc(t('quiz.about'))}">${['any'].concat(VB.IDS).map(opt).join('')}</select>`);
    return h + `<div class="row">${btn('quizStart', t('quiz.start'), false, 'primary')}</div>`;
  }
  h += `<p class="long" id="quizQ">${esc(t('quiz.q', { rot: rotName(q.q.step), phase: phaseName(q.q.weServe), name: nameOf(q.q.id) }))}</p>`;
  if (q.res) h += `<p class="note ${q.res.ok ? 'good' : q.res.legal ? '' : 'bad'}" id="quizResult">${esc(q.res.legal ? infoModel(null).text : t('quiz.fault') + ' ' + pairText('fault', q.res.faults[0]))}</p>`;
  else h += `<p class="muted">${esc(t('quiz.how'))}</p>`;
  h += `<p class="muted" id="quizScore">${esc(t('quiz.score', { right: q.right, total: q.total }))}</p>`;
  return h + `<div class="row">${q.res ? btn('quizNext', t('quiz.next'), false, 'primary') : btn('quizCheck', t('quiz.check'), !q.p, 'primary')}${btn('quizStop', t('quiz.stop'))}</div>`;
}

// Three pairs of feet: clear, level, fault. Front-row player in ink, back-row player in the state colour.
function feetFigure() {
  const foot = (x, y, cls) => `<rect x="${x}" y="${y}" width="9" height="24" rx="4" ${cls}/>`;
  const panel = (ox, by, state, label) => {
    const col = { clear: 'var(--ok)', level: 'var(--level)', fault: 'var(--fault)' }[state];
    return `<g transform="translate(${ox} 0)">` + foot(34, 52, 'style="fill:var(--court-line)"') + foot(52, 52, 'style="fill:var(--court-line)"') +
      foot(72, by, `style="fill:${col}"`) + foot(90, by, `style="fill:${col}"`) +
      `<text x="66" y="136" text-anchor="middle" font-size="14" font-weight="700" style="fill:${col}">${esc(label)}</text></g>`;
  };
  return `<svg class="feet-fig" viewBox="0 0 396 150" role="img" aria-label="${esc(t('rules.p2'))}">` +
    `<rect x="0" y="10" width="396" height="6" style="fill:var(--net)"/><text x="8" y="34" font-size="12" font-weight="600" style="fill:var(--court-ink)">${esc(t('court.net'))}</text>` +
    panel(0, 92, 'clear', t('badge.clear')) + panel(132, 66, 'level', t('badge.level')) + panel(264, 22, 'fault', t('badge.fault')) + '</svg>';
}
function rulesHtml() {
  const p = k => `<p>${esc(t(k))}</p>`, ul = ks => `<ul class="plain">${ks.map(k => `<li>${esc(t(k))}</li>`).join('')}</ul>`, h3 = k => `<h3>${esc(t(k))}</h3>`;
  return sheetHead(t('rules.h1')) + p('rules.p1') + p('rules.p2') + feetFigure() + p('rules.p3') +
    h3('rules.h2') + p('rules.p4') + p('rules.p5') +
    h3('rules.h3') + ul(['rules.l1', 'rules.l2', 'rules.l3', 'rules.l4']) +
    h3('rules.h4') + ul(['rules.a1', 'rules.a2', 'rules.a3', 'rules.a4', 'rules.a5']) +
    `<div class="keys">${h3('rules.h5')}${p('rules.keys')}</div>` +
    field(t('lang.label'), seg(['it', 'en'].map(l => ({ act: 'lang', v: l, label: t('lang.' + l), on: lang() === l }))));
}
const SHEET_HTML = { rally: rallyHtml, score: scoreHtml, team: teamHtml, quiz: quizHtml, rules: rulesHtml };

function renderSheet() {
  if (!ui.sheet) return;
  const box = $('sheet-' + ui.sheet), a = document.activeElement;
  // put keyboard focus back on the control that was used, since the sheet is rebuilt
  const key = a && box.contains(a) ? (a.id ? '#' + a.id : a.dataset.act ? `[data-act="${a.dataset.act}"]` + (a.dataset.v !== undefined ? `[data-v="${a.dataset.v}"]` : '') : null) : null;
  const top = box.scrollTop;
  box.innerHTML = SHEET_HTML[ui.sheet]();
  box.scrollTop = top;
  if (key) { const again = box.querySelector(key); if (again && !again.disabled) again.focus({ preventScroll: true }); }
  ui.shown = '';
}
function syncSheets() {
  for (const s of SHEETS) {
    $('sheet-' + s).classList.toggle('open', ui.sheet === s);
    $('tab-' + s).setAttribute('aria-expanded', ui.sheet === s);
  }
  $('scrim').hidden = wide.matches || !ui.sheet || ui.sheet === 'quiz';
}
function leaveQuiz() { const q = ui.quiz; q.on = false; q.q = null; q.p = null; q.res = null; }
function showSheet(name) {
  const wasQuiz = ui.quiz.on && name !== 'quiz';
  ui.sheet = name;
  if (wasQuiz) { leaveQuiz(); changeScript(false); return; }
  renderSheet();
  syncSheets();
}
function closeSheet() { if (!wide.matches && ui.sheet) showSheet(null); }
function onWide() {
  $('verdict').tabIndex = wide.matches ? -1 : 0;       // on a phone the strip opens the full explanation; beside the panel it is plain text
  if (wide.matches && !ui.sheet) showSheet('rally');
  else if (!wide.matches && ui.sheet && !ui.quiz.on) showSheet(null);
  else syncSheets();
}
// The Rally sheet follows the stage on screen without being rebuilt on every frame.
function syncStageText() {
  const key = ui.ver + ':' + stageNow() + ':' + lang();
  if (key === ui.shown) return;
  ui.shown = key;
  const st = cur.stages[stageNow()].id;
  $('scrub').setAttribute('aria-valuetext', stageTitle(st));
  if (ui.sheet !== 'rally') return;
  const box = $('sheet-rally'), h = box.querySelector('h2'), p = $('rallyText');
  if (h) h.textContent = stageTitle(st);
  if (p) p.textContent = stageText(st);
}

function renderAll() {
  renderControls();
  renderCourtText();
  renderSheet();
  syncSheets();
  renderBanner();
  kick();
}

/* ---------- actions ---------- */
function recordRally(weWin) {
  const e = VB.rally(store.match, weWin, store.set);
  if (!e) return;
  store.view.scenario = 'start';
  changeScript();
  // the reason for the rotation (or for none) shows under the court
  if (VB.setOver(store.match)) showHint(t(store.match.us > store.match.them ? 'log.setwon' : 'log.setlost', { us: e.us, them: e.them }) + ' ' + t('set.next'), 8000);
  else showHint(logLine(e), 3600);
}
function undoRally() {
  if (!VB.undo(store.match)) return;
  store.view.scenario = 'start';
  changeScript();
}
function armed(name) {
  if (ui.armed === name) { ui.armed = null; return true; }
  ui.armed = name;
  renderSheet();
  setTimeout(() => { if (ui.armed === name) { ui.armed = null; renderSheet(); } }, 4000);
  return false;
}
function copyCode() {
  const text = VB.encodeSetup(store);
  const done = ok => {
    const note = $('shareNote');
    if (!note) return;
    note.hidden = false; note.textContent = t(ok ? 'team.copied' : 'team.copyFail');
    if (!ok) { const ta = $('shareCode'); ta.focus(); ta.select(); }
  };
  try { navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); } catch (e) { done(false); }
}
function linkCode() {
  const text = VB.encodeSetup(store);
  ui.hashSeen = text;
  try { location.hash = text; } catch (e) { /* the code can still be copied */ }
  const note = $('shareNote');
  note.hidden = false; note.textContent = t('team.linked');
}
function doImport(setup) {
  VB.applySetup(store, setup);
  ui.imp = { text: '', res: null, done: true };
  ui.pending = null;
  $('banner').hidden = true;
  changeScript();
  toast(t('team.loaded'));
}
function resetAll() {
  const d = VB.defaultStore();
  store.names = {}; store.set = d.set; store.wf = {}; store.pat = {}; store.lanes = {};
  changeScript();
}
function checkHash() {
  let h = '';
  try { h = decodeURIComponent(location.hash.replace(/^#/, '')); } catch (e) { return; }
  if (!/^vrb\d[0-9A-Za-z]+$/.test(h) || h === ui.hashSeen) return;
  ui.hashSeen = h;
  const res = VB.decodeSetup(h);
  if (!res.ok) { toast(t('err.' + res.error), 4500); return; }
  const probe = VB.defaultStore();
  VB.applySetup(probe, res.setup);
  if (VB.encodeSetup(probe) === VB.encodeSetup(store)) return;        // this setup is already loaded
  ui.pending = res.setup;
  renderBanner();
}
function renderBanner() {
  $('banner').hidden = !ui.pending;
  $('bannerText').textContent = t('hash.found');
  $('bannerLoad').textContent = t('hash.load');
  $('bannerIgnore').textContent = t('hash.ignore');
}

function quizNext() {
  const q = ui.quiz, prev = q.q;
  for (let i = 0; i < 6; i++) {
    q.q = VB.quizQuestion(store, Math.random, q.who);
    if (!prev || q.q.step !== prev.step || q.q.weServe !== prev.weServe || q.q.id !== prev.id) break;
  }
  q.p = null; q.res = null;
  setPlaying(false);
  ui.tween = null; ui.morph = null; ui.t = 0;
  rebuild();
  lastInfoSig = '';
  renderAll();
}
function quizCheck() {
  const q = ui.quiz;
  if (!q.p) { showHint(t('quiz.place')); return; }
  q.res = VB.quizCheck(store, q.q, q.p);
  q.total++;
  if (q.res.ok) q.right++;
  lastInfoSig = '';
  renderAll();
}

function onSheetClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act, v = b.dataset.v, L = cur.L;
  switch (act) {
    case 'close': closeSheet(); break;
    case 'side': store.view.side = v; refreshScript(); break;
    case 'passer': store.view.passer = v; refreshScript(); break;
    case 'setTo': store.view.setTo = v; refreshScript(); break;
    case 'lane': { const parts = v.split(':'); VB.setLane(store, L, cur.ctx, parts[0], parts[1]); refreshScript(); break; }
    case 'lines': store.set.lines = !store.set.lines; save(); renderSheet(); kick(); break;
    case 'resetW': VB.resetWhistle(store, L.step, L.weServe); refreshScript(); break;
    case 'resetP': VB.resetAnchors(store); refreshScript(); break;
    case 'resetL': VB.resetLanes(store, L, cur.ctx); refreshScript(); break;
    case 'nsStep': ui.newSet.step = +v; renderSheet(); break;
    case 'nsServe': ui.newSet.weServe = v === 'us'; renderSheet(); break;
    case 'nsTarget': ui.newSet.target = +v; renderSheet(); break;
    case 'newSet': VB.newSet(store.match, ui.newSet); store.view.scenario = 'start'; changeScript(); break;
    case 'resetMatch': if (armed('resetMatch')) { store.match = VB.newMatch({}); store.view.scenario = 'start'; changeScript(); } break;
    case 'libero': store.set.libero = !store.set.libero; changeScript(); break;
    case 'libZone': store.set.liberoZone = +v; refreshScript(); break;
    case 'copy': copyCode(); break;
    case 'link': linkCode(); break;
    case 'read': ui.imp.text = $('importText').value; ui.imp.res = VB.decodeSetup(ui.imp.text); ui.imp.done = false; renderSheet(); break;
    case 'replace': if (ui.imp.res && ui.imp.res.ok) doImport(ui.imp.res.setup); break;
    case 'cancelImport': ui.imp = { text: '', res: null, done: false }; renderSheet(); break;
    case 'resetAll': if (armed('resetAll')) resetAll(); break;
    case 'quizStart': ui.quiz.on = true; ui.quiz.right = 0; ui.quiz.total = 0; quizNext(); break;
    case 'quizCheck': quizCheck(); break;
    case 'quizNext': quizNext(); break;
    case 'quizStop': leaveQuiz(); changeScript(false); break;
    case 'lang': store.lang = v; lastInfoSig = ''; renderAll(); save(); break;
  }
}

function wireControls() {
  $('btnPlay').addEventListener('click', () => setPlaying(!ui.play));
  $('btnPrev').addEventListener('click', () => goStage(Math.ceil(ui.t - 0.001) - 1));
  $('btnNext').addEventListener('click', () => goStage(Math.floor(ui.t + 0.001) + 1));
  $('scrub').addEventListener('input', e => { if (ui.quiz.on) return; setPlaying(false); ui.tween = null; ui.morph = null; ui.t = +e.target.value; kick(); });
  $('btnUs').addEventListener('click', () => recordRally(true));
  $('btnThem').addEventListener('click', () => recordRally(false));
  $('btnUndo').addEventListener('click', undoRally);
  $('serveSwitch').addEventListener('click', () => { store.match.weServe = !store.match.weServe; changeScript(); });
  $('rots').addEventListener('click', e => { const b = e.target.closest('button[data-step]'); if (b) { store.match.step = +b.dataset.step; changeScript(); } });
  $('scen').addEventListener('click', e => {
    const b = e.target.closest('button[data-scen]');
    if (!b) return;
    const v = store.view, s = b.dataset.scen;
    if (s === 'attack' && v.scenario === 'attack') v.side = { R: 'C', C: 'L', L: 'R' }[v.side];      // tapping again moves their attack along the net
    v.scenario = s;
    changeScript();
  });
  $('verdict').addEventListener('click', () => { if (!wide.matches && !ui.quiz.on) showSheet(ui.sheet === 'rally' ? null : 'rally'); });
  $('nav').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'langBtn') { store.lang = lang() === 'it' ? 'en' : 'it'; lastInfoSig = ''; renderAll(); save(); return; }
    const name = b.dataset.sheet;
    if (!wide.matches && ui.sheet === name) showSheet(null); else showSheet(name);
  });
  $('scrim').addEventListener('click', closeSheet);
  $('sheets').addEventListener('click', onSheetClick);
  $('sheets').addEventListener('input', e => {
    const f = e.target;
    if (f.dataset && f.dataset.name) {
      const v = VB.cleanName(f.value);
      if (v) store.names[f.dataset.name] = v; else delete store.names[f.dataset.name];
      renderControls(); renderCourtText();
      const sc = $('shareCode');
      if (sc) sc.value = VB.encodeSetup(store);
      lastInfoSig = ''; ui.shown = '';
      save(); kick();
    } else if (f.id === 'importText') ui.imp.text = f.value;
  });
  $('sheets').addEventListener('change', e => {
    const f = e.target;
    if (f.name === 'serveMode') { store.set.serveMode = f.value; changeScript(); }
    else if (f.id === 'quizWho') ui.quiz.who = f.value;
  });
  $('bannerLoad').addEventListener('click', () => { if (ui.pending) doImport(ui.pending); });
  $('bannerIgnore').addEventListener('click', () => { ui.pending = null; renderBanner(); });
  addEventListener('hashchange', checkHash);

  document.addEventListener('keydown', e => {
    const f = e.target, tag = f && f.tagName;
    if ((tag === 'INPUT' && f.type !== 'range') || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { closeSheet(); return; }
    if (ui.quiz.on) return;
    if (k === 'arrowright') { e.preventDefault(); goStage(Math.floor(ui.t + 0.001) + 1); }
    else if (k === 'arrowleft') { e.preventDefault(); goStage(Math.ceil(ui.t - 0.001) - 1); }
    else if (k === 'arrowdown') { e.preventDefault(); store.match.step = (store.match.step + 1) % 6; changeScript(); }
    else if (k === 'arrowup') { e.preventDefault(); store.match.step = (store.match.step + 5) % 6; changeScript(); }
    else if (k === ' ' && tag !== 'BUTTON') { e.preventDefault(); setPlaying(!ui.play); }
    else if (k === 'w') recordRally(true);
    else if (k === 'l') recordRally(false);
    else if (k === 'u') undoRally();
  });
}
