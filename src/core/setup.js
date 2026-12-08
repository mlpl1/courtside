// Checked against src/core.d.ts by `npm test` (tsconfig.core.json): every VB member must match its declared type.
/**
 * @typedef {import('../core.d.ts').Id} Id
 * @typedef {import('../core.d.ts').Pt} Pt
 * @typedef {import('../core.d.ts').Decoded} Decoded
 * @typedef {import('../core.d.ts').Setup} Setup
 * @typedef {import('../core.d.ts').Call} Call
 * @typedef {import('../core.d.ts').Plan} Plan
 * @typedef {import('../core.d.ts').LegacyPlan} LegacyPlan
 * @typedef {import('../core.d.ts').Side} Side
 */
/** @param {import('../core.d.ts').CoreInternal} VB */
export default function (VB) {
  /* ---------- the one object the page saves ---------- */
  VB.defaultStore = function () {
    return {
      v: 3,
      lang: null, // 'en' | 'it'; null = follow the browser
      names: {}, // { S: 'Marta', ... }
      set: { serveMode: 'free', liberoZone: 5, libero: true, lines: true },
      wf: {}, // whistle formations: { '3r': { OH2: [x, y] } }
      pat: {}, // team spots after the whistle: { 'base.BL': [x, y] } (defence spots live in the calls)
      calls: [{ id: 'c1', name: '', note: '', at: 0, def: {} }], // the team's block calls: defence spots { 'defR.BL': [x, y] }
      plans: [{ id: 'p1', name: '', at: 0, use: {}, lanes: {} }], // game plans: the call used per attack side { R: 'c2' } and attack lanes { '0r': { OH, MB, OPP, OHb } }
      plan: 'p1', // the open plan
      player: false, // view-only: the board shows the plans of a shared link and cannot change them
      me: null, // the player the view highlights (device only, never in a setup code)
      from: 0, // the day the plans last loaded were shared (device only)
      match: VB.newMatch({}),
      view: { scenario: 'start', side: 'R', setTo: 'OH', passer: null, call: null } // call: picked on screen (device only), null = the plan's
    };
  };

  /** @param {unknown} v @returns {v is Record<string, any>} */
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const isPos = p => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const ROLES = ['OH', 'MB', 'OPP', 'OHb'];
  const SIDES = /** @type {Side[]} */ (['R', 'C', 'L']);
  const CALLS_KEPT = 64; // a hard cap on what storage or a code can bring in; "New call" stops at VB.CALLS_MAX
  const LANES = ['L', 'C', 'R', 'BC', 'BR', '-'];
  const SERVE_MODES = ['free', 'order', 'old'];
  VB.NAME_MAX = 14;
  VB.cleanName = v => (typeof v === 'string' ? Array.from(v.trim()).slice(0, VB.NAME_MAX).join('').trim() : '');

  function cleanNames(raw) {
    const out = {};
    if (isObj(raw))
      for (const id of VB.IDS) {
        const n = VB.cleanName(raw[id]);
        if (n) out[id] = n;
      }
    return out;
  }
  /** @returns {Setup['set']} */
  function cleanSetup(raw) {
    // serve rule, libero zone, libero on/off
    const d = VB.defaultStore().set,
      s = isObj(raw) ? raw : {};
    return {
      serveMode: SERVE_MODES.includes(s.serveMode) ? s.serveMode : d.serveMode,
      liberoZone: s.liberoZone === 6 ? 6 : 5,
      libero: typeof s.libero === 'boolean' ? s.libero : d.libero
    };
  }
  function cleanWf(raw) {
    const out = {};
    if (!isObj(raw)) return out;
    for (const key of Object.keys(raw)) {
      if (!/^[0-5](r|sB|sO)$/.test(key) || !isObj(raw[key])) continue;
      const L = VB.lineup(+key[0], key[1] === 's', { libero: false }),
        f = {};
      for (const id of VB.STARTERS) if (isPos(raw[key][id])) f[id] = VB.clampWhistle(L, id, raw[key][id]);
      if (Object.keys(f).length) out[key] = f;
    }
    return out;
  }
  function cleanPat(raw) {
    const out = {};
    if (isObj(raw))
      for (const key of Object.keys(VB.ANCHORS))
        if (isPos(raw[key])) {
          const q = VB.clampAnchor(key, raw[key]);
          if (q) out[key] = q;
        }
    return out;
  }
  const callKeys = (o, want) => Object.fromEntries(Object.entries(o).filter(([k]) => VB.isCallKey(k) === want));
  const okPlan = (p, out) => isObj(p) && typeof p.id === 'string' && /^p\d{1,4}$/.test(p.id) && !out.some(q => q.id === p.id);
  /** @returns {Call[]} at least one */
  function cleanCalls(raw) {
    const out = [];
    for (const c of Array.isArray(raw) ? raw : []) {
      if (out.length >= CALLS_KEPT) break;
      if (!isObj(c) || typeof c.id !== 'string' || !/^c\d{1,4}$/.test(c.id) || out.some(q => q.id === c.id)) continue;
      out.push({
        id: c.id,
        name: VB.cleanPlanName(c.name),
        note: VB.cleanCallNote(c.note),
        at: isInt(c.at, 0, 1e6) ? c.at : 0,
        def: callKeys(cleanPat(c.def), true)
      });
    }
    return out.length ? out : VB.defaultStore().calls;
  }
  // calls: the cleaned calls; a choice of any other id is dropped, so the plan uses the first call there
  /** @returns {Plan[]} */
  function cleanPlans(raw, calls) {
    const out = [];
    for (const p of Array.isArray(raw) ? raw : []) {
      if (!okPlan(p, out)) continue;
      const use = {};
      if (isObj(p.use)) for (const side of SIDES) if (calls.some(c => c.id === p.use[side])) use[side] = p.use[side];
      out.push({ id: p.id, name: VB.cleanPlanName(p.name), at: isInt(p.at, 0, 1e6) ? p.at : 0, use, lanes: cleanLanes(p.lanes) });
    }
    return out;
  }
  // plans as stores and codes kept them before block calls, each with its own defence spots
  /** @returns {LegacyPlan[]} */
  function cleanLegacyPlans(raw) {
    const out = [];
    for (const p of Array.isArray(raw) ? raw : []) {
      if (!okPlan(p, out)) continue;
      out.push({
        id: p.id,
        name: VB.cleanPlanName(p.name),
        at: isInt(p.at, 0, 1e6) ? p.at : 0,
        def: callKeys(cleanPat(p.def), true),
        lanes: cleanLanes(p.lanes)
      });
    }
    return out;
  }
  // The team's calls and the plans, from either shape; no plans at all gives the default ones. Upgraded calls obey the
  // same cap as saved ones (a plan whose call is past it loses that choice), so the next load changes nothing.
  /** @returns {{ calls: Call[], plans: Plan[] }} */
  function callsAndPlans(o) {
    if (o.legacy && !o.legacy.length) return { calls: VB.defaultStore().calls, plans: VB.defaultStore().plans };
    const up = o.legacy ? VB.callsFromPlans(o.legacy) : null,
      calls = up ? up.calls.slice(0, CALLS_KEPT) : o.calls,
      plans = cleanPlans(up ? up.plans : o.plans, calls);
    return { calls, plans: plans.length ? plans : VB.defaultStore().plans };
  }
  function cleanLanes(raw) {
    const out = {};
    if (!isObj(raw)) return out;
    for (const key of Object.keys(raw)) {
      const v = raw[key];
      if (!/^[0-5][rt]$/.test(key) || !isObj(v) || !ROLES.every(r => LANES.includes(v[r]))) continue;
      out[key] = { OH: v.OH, MB: v.MB, OPP: v.OPP, OHb: v.OHb };
    }
    return out;
  }
  const CODES = ['point', 'sideout', 'lost', 'their', 'setwon', 'setlost'];
  function cleanEntry(e) {
    if (
      !isObj(e) ||
      !CODES.includes(e.code) ||
      !isInt(e.n, 0, 999) ||
      !isInt(e.us, 0, 99) ||
      !isInt(e.them, 0, 99) ||
      !isInt(e.step, 0, 5) ||
      !isInt(e.rot, 1, 6) ||
      !VB.STARTERS.includes(e.server)
    )
      return null;
    return {
      n: e.n,
      us: e.us,
      them: e.them,
      code: e.code,
      step: e.step,
      rot: e.rot,
      server: e.server,
      libero: e.libero === 'in' || e.libero === 'out' ? e.libero : null,
      libFor: e.libFor === 'MB1' || e.libFor === 'MB2' ? e.libFor : null
    };
  }
  const okSets = s => isObj(s) && isInt(s.us, 0, 9) && isInt(s.them, 0, 9);
  // m: the match after its own fields and log were cleaned; a snapshot from past its end would undo into nothing
  function cleanSnap(raw, m) {
    if (typeof raw !== 'string') return null;
    let s;
    try {
      s = JSON.parse(raw);
    } catch {
      return null;
    }
    return isObj(s) &&
      isInt(s.step, 0, 5) &&
      typeof s.weServe === 'boolean' &&
      isInt(s.us, 0, 99) &&
      isInt(s.them, 0, 99) &&
      okSets(s.sets) &&
      isInt(s.n, 0, m.n) &&
      isInt(s.logLen, 0, m.log.length)
      ? raw
      : null;
  }
  function cleanMatch(raw) {
    const m = VB.newMatch({});
    if (!isObj(raw) || !isInt(raw.step, 0, 5) || typeof raw.weServe !== 'boolean' || !isInt(raw.us, 0, 99) || !isInt(raw.them, 0, 99)) return m;
    m.step = raw.step;
    m.weServe = raw.weServe;
    m.us = raw.us;
    m.them = raw.them;
    m.target = raw.target === 15 ? 15 : 25;
    if (okSets(raw.sets)) m.sets = { us: raw.sets.us, them: raw.sets.them };
    m.n = isInt(raw.n, 0, 999) ? raw.n : m.us + m.them;
    if (Array.isArray(raw.log))
      m.log = raw.log
        .map(cleanEntry)
        .filter(e => e !== null)
        .slice(-300);
    if (Array.isArray(raw.hist))
      m.hist = raw.hist
        .map(h => cleanSnap(h, m))
        .filter(s => s !== null)
        .slice(-400);
    return m;
  }

  // Turns whatever storage hands back into a store the board can run on.
  VB.sanitizeStore = function (raw) {
    const s = VB.defaultStore();
    if (!isObj(raw)) return s;
    if (raw.lang === 'en' || raw.lang === 'it') s.lang = raw.lang;
    s.names = cleanNames(raw.names);
    Object.assign(s.set, cleanSetup(raw.set));
    if (isObj(raw.set) && typeof raw.set.lines === 'boolean') s.set.lines = raw.set.lines;
    s.wf = cleanWf(raw.wf);
    const pat = cleanPat(raw.pat);
    s.pat = callKeys(pat, false);
    const ver = typeof raw.v === 'number' ? raw.v : 0;
    const { calls, plans } = callsAndPlans(
      ver >= 3
        ? { calls: cleanCalls(raw.calls), plans: raw.plans }
        : ver >= 2 && Array.isArray(raw.plans)
          ? { legacy: cleanLegacyPlans(raw.plans) } // step 1 and 2: each plan with its own defence spots
          : { legacy: [{ id: 'p1', name: '', at: 0, def: callKeys(pat, true), lanes: cleanLanes(raw.lanes) }] } // before plans: one plan
    );
    s.calls = calls;
    s.plans = plans;
    s.plan = plans.some(p => p.id === raw.plan) ? raw.plan : plans[0].id;
    s.player = raw.player === true;
    if (VB.IDS.includes(raw.me)) s.me = raw.me;
    if (isInt(raw.from, 0, 1e6)) s.from = raw.from;
    s.match = cleanMatch(raw.match);
    if (isObj(raw.view)) {
      const v = raw.view;
      if (v.scenario === 'attack' || v.scenario === 'free') s.view.scenario = v.scenario;
      if (v.side === 'C' || v.side === 'L') s.view.side = v.side;
      if (ROLES.includes(v.setTo)) s.view.setTo = v.setTo;
      if (VB.IDS.includes(v.passer)) s.view.passer = v.passer;
      if (calls.some(c => c.id === v.call)) s.view.call = v.call;
    }
    return s;
  };

  /* ---------- setup code: names, settings, formations, spots, the block calls and every game plan as letters and digits ---------- */
  const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  // Custom spots travel in a code as their index in this list, so its order is part of the code format: append new
  // anchors at the end, never reorder or rename (a test checks every anchor is listed). It does not follow VB.ANCHORS.
  const ANCHOR_KEYS = Object.freeze([
    'target',
    'ap.L',
    'ap.C',
    'ap.R',
    'ap.BR',
    'ap.BC',
    'hit.L',
    'hit.C',
    'hit.R',
    'hit.BR',
    'hit.BC',
    'cov.L.S',
    'cov.L.M',
    'cov.L.1',
    'cov.L.2',
    'cov.L.3',
    'cov.C.S',
    'cov.C.M',
    'cov.C.1',
    'cov.C.2',
    'cov.C.3',
    'cov.R.S',
    'cov.R.M',
    'cov.R.1',
    'cov.R.2',
    'cov.R.3',
    'cov.BR.S',
    'cov.BR.M',
    'cov.BR.1',
    'cov.BR.2',
    'cov.BR.3',
    'cov.BC.S',
    'cov.BC.M',
    'cov.BC.1',
    'cov.BC.2',
    'cov.BC.3',
    'base.FL',
    'base.FM',
    'base.FR',
    'base.BL',
    'base.BM',
    'base.BR',
    'defR.FL',
    'defR.FM',
    'defR.FR',
    'defR.BL',
    'defR.BM',
    'defR.BR',
    'defC.FL',
    'defC.FM',
    'defC.FR',
    'defC.BL',
    'defC.BM',
    'defC.BR',
    'defL.FL',
    'defL.FM',
    'defL.FR',
    'defL.BL',
    'defL.BM',
    'defL.BR',
    'free.FL',
    'free.FM',
    'free.FR',
    'free.BL',
    'free.BM',
    'free.BR'
  ]);
  VB.SETUP_ANCHORS = ANCHOR_KEYS;
  const LANE_CH = { L: 'L', C: 'C', R: 'R', BC: 'P', BR: 'B', '-': '-' };
  const CH_LANE = { L: 'L', C: 'C', R: 'R', P: 'BC', B: 'BR', '-': '-' };
  const cm = p => [Math.round(p[0] * 100), Math.round(p[1] * 100)];
  const m = q => [q[0] / 100, q[1] / 100];
  const utf8 = s => Array.from(new TextEncoder().encode(s));
  const fromUtf8 = b => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(b));
  function fletcher(bytes) {
    let a = 0,
      b = 0;
    for (const x of bytes) {
      a = (a + x) % 255;
      b = (b + a) % 255;
    }
    return [b, a];
  }

  const spotsOf = spots => {
    const out = {};
    for (const key of Object.keys(spots)) {
      const i = ANCHOR_KEYS.indexOf(key);
      if (i >= 0) out[i] = cm(spots[key]);
    }
    return out;
  };
  const spotsFrom = raw => {
    const out = {};
    if (isObj(raw)) for (const i of Object.keys(raw)) if (ANCHOR_KEYS[i] && isPos(raw[i])) out[ANCHOR_KEYS[i]] = m(raw[i]);
    return out;
  };
  const lanesOf = lanes => Object.fromEntries(Object.entries(lanes).map(([key, v]) => [key, ROLES.map(r => LANE_CH[v[r]]).join('')]));
  const lanesFrom = raw => {
    const out = {};
    if (isObj(raw))
      for (const key of Object.keys(raw)) {
        const v = String(raw[key]);
        out[key] = Object.fromEntries(ROLES.map((r, i) => [r, CH_LANE[v[i]]]));
      }
    return out;
  };
  const part = o => (Object.keys(o).length ? o : 0);

  // Version 3: [names|0, flags, wf|0, team spots|0, plans, open, day, player, calls], where a plan is
  // [name, at, [call R, call C, call L], lanes|0] (index into calls, -1 = not set) and a call is [name, note, at, spots|0].
  // open: the index of the plan the code says is open; sameSetup passes 0 so that which plan is open does not count
  function encode(store, day, open, player = false) {
    const names = VB.IDS.map(id => store.names[id] || '');
    while (names.length && !names[names.length - 1]) names.pop();
    const wf = {};
    for (const key of Object.keys(store.wf)) wf[key] = VB.STARTERS.map(id => (store.wf[key][id] ? cm(store.wf[key][id]) : 0));
    const flags = SERVE_MODES.indexOf(store.set.serveMode) * 4 + (store.set.liberoZone === 6 ? 2 : 0) + (store.set.libero ? 1 : 0);
    const calls = store.calls.map(c => [c.name, c.note, c.at, part(spotsOf(c.def))]);
    const callAt = id => store.calls.findIndex(c => c.id === id);
    const plans = store.plans.map(p => [p.name, p.at, SIDES.map(side => callAt(p.use[side])), part(lanesOf(p.lanes))]);
    const bytes = utf8(JSON.stringify([names.length ? names : 0, flags, part(wf), part(spotsOf(store.pat)), plans, open, day, player ? 1 : 0, calls]));
    let n = BigInt(
      '0x01' +
        bytes
          .concat(fletcher(bytes))
          .map(x => x.toString(16).padStart(2, '0'))
          .join('')
    );
    let out = '';
    while (n > 0n) {
      out = B62[Number(n % 62n)] + out;
      n /= 62n;
    }
    return 'vrb3' + out;
  }
  VB.encodeSetup = (store, day = 0, player = false) => encode(store, day, Math.max(0, store.plans.indexOf(VB.openPlan(store))), player);

  // Returns { ok: true, setup } or { ok: false, error: 'format' | 'version' | 'damaged' }.
  VB.decodeSetup = function (text) {
    if (typeof text !== 'string') return { ok: false, error: 'format' };
    const found = text.replace(/\s+/g, '').match(/vrb(\d)([0-9A-Za-z]*)$/);
    if (!found) return { ok: false, error: 'format' };
    const ver = ['1', '2', '3'].indexOf(found[1]) + 1;
    if (!ver) return { ok: false, error: 'version' };
    /** @type {Decoded} */
    const bad = { ok: false, error: 'damaged' };
    let n = 0n;
    for (const ch of found[2]) n = n * 62n + BigInt(B62.indexOf(ch));
    let hex = n.toString(16);
    if (hex.length % 2) hex = '0' + hex;
    const all = /** @type {RegExpMatchArray} */ (hex.match(/../g)).map(h => parseInt(h, 16)); // hex has an even length of at least 2
    if (all.length < 4 || all[0] !== 1) return bad;
    const bytes = all.slice(1, -2),
      sum = fletcher(bytes);
    if (sum[0] !== all[all.length - 2] || sum[1] !== all[all.length - 1]) return bad;
    let p;
    try {
      p = JSON.parse(fromUtf8(bytes));
    } catch {
      return bad;
    }
    // versions 2 and 3 may grow at the end (step 2 appended the player flag to version 2): unknown elements are ignored
    if (!Array.isArray(p) || p.length < [5, 7, 9][ver - 1] || (ver === 1 && p.length !== 5) || !isInt(p[1], 0, 11)) return bad;
    const names = {},
      wf = {};
    if (Array.isArray(p[0]))
      p[0].forEach((v, i) => {
        if (VB.IDS[i]) names[VB.IDS[i]] = v;
      });
    if (isObj(p[2]))
      for (const key of Object.keys(p[2])) {
        wf[key] = {};
        if (Array.isArray(p[2][key]))
          p[2][key].forEach((q, i) => {
            if (isPos(q) && VB.STARTERS[i]) wf[key][VB.STARTERS[i]] = m(q);
          });
      }
    const pat = cleanPat(spotsFrom(p[3]));
    const rows = raw => (Array.isArray(raw) ? raw : []);
    const plan = (q, i, more) => (Array.isArray(q) ? { id: 'p' + (i + 1), name: q[0], at: q[1], lanes: lanesFrom(q[3]), ...more(q) } : null);
    const useFrom = raw => {
      const out = {}; // -1 or junk: not set; an index past the calls is dropped with the unknown ids
      if (Array.isArray(raw))
        SIDES.forEach((side, i) => {
          if (isInt(raw[i], 0, 1e4)) out[side] = 'c' + (raw[i] + 1);
        });
      return out;
    };
    const { calls, plans } = callsAndPlans(
      ver === 3
        ? {
            calls: cleanCalls(
              rows(p[8]).map((q, i) => (Array.isArray(q) ? { id: 'c' + (i + 1), name: q[0], note: q[1], at: q[2], def: spotsFrom(q[3]) } : null))
            ),
            plans: rows(p[4]).map((q, i) => plan(q, i, q => ({ use: useFrom(q[2]) })))
          }
        : ver === 2
          ? { legacy: cleanLegacyPlans(rows(p[4]).map((q, i) => plan(q, i, q => ({ def: spotsFrom(q[2]) })))) }
          : { legacy: cleanLegacyPlans([{ id: 'p1', name: '', at: 0, def: callKeys(pat, true), lanes: lanesFrom(p[4]) }]) }
    );
    const open = ver === 1 ? 'p1' : 'p' + (isInt(p[5], 0, 1e4) ? p[5] + 1 : 1),
      day = ver > 1 && isInt(p[6], 0, 1e6) ? p[6] : 0;
    return {
      ok: true,
      setup: {
        names: cleanNames(names),
        set: cleanSetup({ serveMode: SERVE_MODES[p[1] >> 2], liberoZone: p[1] & 2 ? 6 : 5, libero: !!(p[1] & 1) }),
        wf: cleanWf(wf),
        pat: callKeys(pat, false),
        calls,
        plans,
        plan: plans.some(q => q.id === open) ? open : plans[0].id,
        day,
        player: ver > 1 && p[7] === 1
      }
    };
  };

  VB.applySetup = function (store, setup) {
    store.names = setup.names;
    Object.assign(store.set, setup.set);
    store.wf = setup.wf;
    store.pat = setup.pat;
    store.calls = setup.calls;
    store.view.call = null; // the plan's call for the side, from the new calls
    const keep = VB.openPlan(store).name; // an unnamed plan has no name to follow
    store.plans = setup.plans;
    store.plan = ((keep && setup.plans.find(p => p.name === keep)) || setup.plans.find(p => p.id === setup.plan) || setup.plans[0]).id;
    if (setup.player) store.player = true; // sticky: only "Leave player view" turns it off
    store.from = setup.day;
  };
  VB.setupSummary = setup => ({
    names: Object.keys(setup.names).length,
    formations: Object.keys(setup.wf).length,
    spots: Object.keys(setup.pat).length + setup.calls.reduce((n, c) => n + Object.keys(c.def).length, 0),
    plans: setup.plans.length
  });
  VB.sameSetup = function (store, setup) {
    const probe = VB.defaultStore();
    VB.applySetup(probe, setup);
    return encode(probe, 0, 0) === encode(store, 0, 0);
  };

  /* ---------- quiz: "where do you stand in S4 on receive?" ---------- */
  VB.QUIZ_RADIUS = 1.0;
  // Every plan and side that chooses a call that still exists: what a plan question can be about.
  VB.quizPlanChoices = function (store) {
    const out = [];
    for (const plan of store.plans)
      for (const side of /** @type {const} */ (['R', 'C', 'L'])) {
        const call = plan.use[side];
        if (call && store.calls.some(c => c.id === call)) out.push({ plan: plan.id, side, call });
      }
    return out;
  };
  // kinds: 'whistle' (default), 'calls' (call and plan questions) or 'both'. The kind is drawn only on the last two.
  VB.quizQuestion = function (store, rnd, who, kinds) {
    /** @type {Partial<import('../core.d.ts').QuizQuestion>} */
    let extra = { kind: 'whistle' };
    if (kinds === 'calls' || kinds === 'both') {
      if (!(kinds === 'both' && rnd() < 0.5)) {
        const choices = VB.quizPlanChoices(store);
        if (choices.length && rnd() < 0.5) {
          const c = choices[Math.floor(rnd() * choices.length)];
          extra = { kind: 'plan', side: c.side, call: c.call, plan: c.plan };
        } else
          extra = {
            kind: 'call',
            side: /** @type {const} */ (['R', 'C', 'L'])[Math.floor(rnd() * 3)],
            call: store.calls[Math.floor(rnd() * store.calls.length)].id
          };
      }
    }
    for (let i = 0; i < 400; i++) {
      const step = Math.floor(rnd() * 6),
        weServe = rnd() < 0.5;
      const L = VB.lineup(step, weServe, store.set);
      if (!who || who === 'any') return { ...extra, step, weServe, id: L.court[Math.floor(rnd() * 6)] };
      const id = /** @type {Id} */ (who);
      if (L.court.includes(id)) return { ...extra, step, weServe, id };
    }
    return { ...extra, step: 0, weServe: false, id: 'S' };
  };
  VB.clampQuiz = function (L, q, p) {
    return !q.kind || q.kind === 'whistle' ? VB.clampWhistle(L, q.id, p) : /** @type {Pt} */ (VB.clampAnchor('defR.FL', p));
  };
  VB.sameQuestion = function (a, b) {
    return (
      !!a &&
      (a.kind ?? 'whistle') === (b.kind ?? 'whistle') &&
      a.step === b.step &&
      a.weServe === b.weServe &&
      a.id === b.id &&
      a.side === b.side &&
      a.call === b.call &&
      a.plan === b.plan
    );
  };
  // Right = no positional fault, and within a metre of the saved spot: the whistle formation, or, for a calls question,
  // the spot the asked call gives that player at the block of their attack.
  VB.quizCheck = function (store, q, p) {
    const L = VB.lineup(q.step, q.weServe, store.set);
    if (q.kind === 'call' || q.kind === 'plan') {
      // The spot the Rally sheet draws for that block call; no overlap rule applies against their attack.
      const view = /** @type {import('../core.d.ts').ScriptView} */ ({ step: q.step, weServe: q.weServe, scenario: 'attack', side: q.side, call: q.call });
      const target = /** @type {Pt} */ (VB.buildScript(store, view).poses[1][q.id]?.p.slice());
      const placed = VB.clampQuiz(L, q, p);
      const d = Math.hypot(placed[0] - target[0], placed[1] - target[1]);
      return { ok: d <= VB.QUIZ_RADIUS + 1e-9, legal: true, state: null, dist: VB.round2(d), target, placed, faults: [] };
    }
    const wf = VB.whistle(store, q.step, q.weServe),
      pos = {};
    for (const c of L.court) pos[c] = wf[/** @type {import('../core.d.ts').Starter} */ (L.starterOf(c))];
    const target = /** @type {Pt} */ (pos[q.id].slice());
    pos[q.id] = VB.clampWhistle(L, q.id, p);
    const res = VB.checkOverlap(L, pos, VB.overlapMode(q.weServe, store.set.serveMode));
    const z = L.zoneOf(q.id),
      mine = res.pairs.filter(x => x.a === z || x.b === z);
    const state = res.applies ? VB.worstOf(mine) : null;
    const legal = !res.applies || res.soft || state !== 'fault';
    const d = Math.hypot(pos[q.id][0] - target[0], pos[q.id][1] - target[1]);
    return {
      ok: legal && d <= VB.QUIZ_RADIUS + 1e-9,
      legal,
      state,
      dist: VB.round2(d),
      target,
      placed: /** @type {Pt} */ (pos[q.id]),
      faults: mine.filter(x => x.state === 'fault')
    };
  };
}
