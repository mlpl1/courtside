// Checked against src/core.d.ts by `npm test` (tsconfig.core.json): every VB member must match its declared type.
/**
 * @typedef {import('../core.d.ts').LogEntry} LogEntry
 */
/** @param {import('../core.d.ts').CoreInternal} VB */
export default function (VB) {
  /* ---------- score, serve and rotation (rule 7.6) ---------- */
  VB.newMatch = function (o) {
    o = o || {};
    return {
      step: VB.normStep(o.step || 0),
      weServe: o.weServe !== false,
      us: 0,
      them: 0,
      target: o.target === 15 ? 15 : 25,
      sets: { us: 0, them: 0 },
      n: 0,
      log: [],
      hist: []
    };
  };

  VB.setOver = m => (m.us >= m.target || m.them >= m.target) && Math.abs(m.us - m.them) >= 2;

  // Records one rally. The team that wins the rally scores; if it was receiving it also wins the serve
  // and rotates one position clockwise. Returns the log entry, or null when the set is already over.
  // Entry codes: point (won on our serve), sideout (won on theirs), lost (lost our serve), their (lost on theirs).
  VB.rally = function (m, weWin, set) {
    if (VB.setOver(m)) return null;
    m.hist.push(JSON.stringify({ step: m.step, weServe: m.weServe, us: m.us, them: m.them, sets: m.sets, n: m.n, logLen: m.log.length }));
    if (m.hist.length > 400) m.hist.shift();
    const before = VB.lineup(m.step, m.weServe, set);
    let code;
    if (weWin) {
      m.us++;
      if (m.weServe) code = 'point';
      else {
        code = 'sideout';
        m.step = (m.step + 1) % 6;
        m.weServe = true;
      }
    } else {
      m.them++;
      code = m.weServe ? 'lost' : 'their';
      m.weServe = false;
    }
    m.n++;
    const after = VB.lineup(m.step, m.weServe, set);
    const came = after.court.filter(c => !before.court.includes(c));
    /** @type {LogEntry} */
    const entry = {
      n: m.n,
      us: m.us,
      them: m.them,
      code,
      step: m.step,
      rot: after.zones.S,
      server: after.server,
      libero: came.length ? (came[0] === 'L' ? 'in' : 'out') : null, // libero replacement before the next serve
      libFor: after.liberoFor
    };
    m.log.push(entry);
    if (VB.setOver(m)) {
      const won = m.us > m.them;
      m.sets[won ? 'us' : 'them']++;
      m.log.push({
        n: m.n,
        us: m.us,
        them: m.them,
        code: won ? 'setwon' : 'setlost',
        step: m.step,
        rot: entry.rot,
        server: entry.server,
        libero: null,
        libFor: entry.libFor
      });
    }
    return entry;
  };

  VB.undo = function (m) {
    const raw = m.hist.pop();
    if (!raw) return false;
    const s = JSON.parse(raw);
    m.step = s.step;
    m.weServe = s.weServe;
    m.us = s.us;
    m.them = s.them;
    m.sets = s.sets;
    m.n = s.n;
    m.log.length = s.logLen;
    return true;
  };

  VB.newSet = function (m, o) {
    o = o || {};
    m.step = VB.normStep(o.step || 0);
    m.weServe = o.weServe !== false;
    m.target = o.target === 15 ? 15 : 25;
    m.us = 0;
    m.them = 0;
    m.n = 0;
    m.log = [];
    m.hist = [];
  };
}
