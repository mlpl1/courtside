// Screenshots of the board's main views, and a pixel comparison of two sets of them.
// Used to show that a styling change (such as moving CSS into Tailwind utilities) leaves the page looking the same.
//   node test/screens.mjs shoot <dir>            -> one PNG per scene, viewport and theme (PAGE picks the HTML file, default dist/index.html)
//   node test/screens.mjs compare <dirA> <dirB>  -> lists every PNG that differs and how many pixels; writes <dirB>/diff/<name>.png in red
// Chromium's anti-aliasing of rounded corners in a scrolled column can change by a few levels between two runs of the same
// page; a file whose pixels all differ by at most NOISE is listed apart as "noise", not as a difference.
// Once in a while the ball over the server is drawn a frame apart (seen in the laptop Team scene, about 50 pixels
// on the ball and the setter's puck): a difference there that a second shoot of the same page does not repeat is timing.
// Scenes run with reduced motion so nothing is mid-animation; a sheet or side column that scrolls is shot once per screenful.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import VB from '../src/core.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [mode, a, b] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NOISE = 16; // largest change in one colour channel (0-255) still counted as anti-aliasing noise

const VIEWS = [
  { name: 'phone', w: 390, h: 740, dpr: 2, mobile: true },
  { name: 'short', w: 390, h: 667, dpr: 2, mobile: true }, // the short-phone rules (601 to 700 px high)
  { name: 'sideways', w: 740, h: 390, dpr: 2, mobile: true }, // a phone held sideways gets the two-column layout
  { name: 'laptop', w: 1280, h: 800, dpr: 1 }
];

// a saved store with the setter moved to where the whistle verdict is a fault, or tight
const seeded = at => {
  const s = VB.defaultStore();
  s.match.weServe = false;
  s.wf[VB.whistleKey(0, false)] = { S: at };
  s.names.S = 'Anna';
  s.names.OH1 = 'Bea';
  return JSON.stringify(s);
};
const withName = () => {
  const s = VB.defaultStore();
  s.names.S = 'Marta';
  return VB.encodeSetup(s);
};

// Each scene starts from a fresh page. `snap(name)` shoots the screen and every screenful of the open sheet or side column.
const SCENES = {
  home: async ({ snap }) => snap('home'),
  attack: async ({ page, snap }) => {
    await page.click('#scen button[data-scen="attack"]');
    await page.click('#btnNext');
    await snap('attack');
  },
  fault: { store: seeded([8.4, 4.0]), run: async ({ snap }) => snap('fault') },
  tight: { store: seeded([8.5, 5.1]), run: async ({ snap }) => snap('tight') },
  rally: async ({ page, snap, sheet }) => {
    await sheet('rally');
    await snap('rally');
    await page.click('#sheet-rally [data-act="lines"]');
    await snap('rally-lines');
  },
  // the pass and set choices (chips) show only when we receive or they attack
  rallyReceive: async ({ page, snap, sheet }) => {
    await page.click('#serveSwitch');
    await sheet('rally');
    await snap('rally-receive');
  },
  rallyAttack: async ({ page, snap, sheet }) => {
    await page.click('#scen button[data-scen="attack"]');
    await sheet('rally');
    await snap('rally-attack');
  },
  score: async ({ page, snap, sheet }) => {
    for (const id of ['#btnUs', '#btnUs', '#btnThem', '#btnUs']) await page.click(id);
    await sheet('score');
    await snap('score');
    await page.click('#sheet-score [data-act="newSet"]'); // a set in progress: the first press asks to confirm
    await snap('score-armed');
  },
  setOver: async ({ page, snap, sheet }) => {
    for (let i = 0; i < 25; i++) await page.click('#btnUs');
    await snap('set-over');
    await sheet('score');
    await snap('set-over-log');
  },
  team: async ({ page, snap, sheet, settle }) => {
    await sheet('team');
    await page.fill('#name-S', 'Anna');
    await page.fill('#name-OH1', 'Bea');
    await page.evaluate(() => document.activeElement.blur());
    await snap('team');
    await page.click('#sheet-team [data-act="copy"]');
    await settle();
    await snap('team-copied');
    await page.fill('#importText', 'not a code');
    await page.click('#sheet-team [data-act="read"]');
    await page.evaluate(() => document.activeElement.blur());
    await snap('team-bad-code');
    await page.fill('#importText', withName());
    await page.click('#sheet-team [data-act="read"]');
    await page.evaluate(() => document.activeElement.blur());
    await snap('team-good-code');
  },
  quiz: async ({ page, snap, sheet }) => {
    await sheet('quiz');
    await snap('quiz');
    await page.click('#sheet-quiz [data-act="quizStart"]');
    await snap('quiz-question');
    await page.focus('#court');
    await page.keyboard.press('ArrowUp');
    await snap('quiz-placed');
    await page.keyboard.press('Enter');
    await snap('quiz-answer');
  },
  rules: async ({ snap, sheet }) => {
    await sheet('rules');
    await snap('rules');
  },
  banner: { hash: withName(), run: async ({ snap }) => snap('banner') },
  toast: {
    hash: (c => c.slice(0, -4) + (c.endsWith('aaaa') ? 'bbbb' : 'aaaa'))(withName()),
    run: async ({ snap }) => snap('toast')
  },
  focus: async ({ page, snap }) => {
    await page.keyboard.press('Shift'); // a key press first, so the browser draws the keyboard focus ring
    await page.focus('#btnUs');
    await snap('focus');
  }
};

async function shoot(dir) {
  const url = 'file://' + path.resolve(root, process.env.PAGE || 'dist/index.html');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  const jobs = [];
  for (const v of VIEWS) for (const dark of [false, true]) for (const [scene, def] of Object.entries(SCENES)) jobs.push({ v, dark, scene, def });
  let count = 0;
  const failed = [];
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { v, dark, scene, def } = job;
      const { run, store, hash } = typeof def === 'function' ? { run: def } : def;
      const ctx = await browser.newContext({
        viewport: { width: v.w, height: v.h },
        deviceScaleFactor: v.dpr,
        isMobile: !!v.mobile,
        hasTouch: !!v.mobile,
        colorScheme: dark ? 'dark' : 'light',
        locale: 'en-GB',
        reducedMotion: 'reduce'
      });
      ctx.setDefaultTimeout(5000);
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
      // the quiz picks its questions at random: a seeded generator makes every run ask the same ones
      await ctx.addInitScript(() => {
        let s = 42;
        Math.random = () => {
          s = (s * 1103515245 + 12345) % 2147483648;
          return s / 2147483648;
        };
      });
      if (store) await ctx.addInitScript(s => localStorage.setItem('vrb3', s), store);
      const page = await ctx.newPage();
      const prefix = `${v.name}-${dark ? 'dark' : 'light'}-`;
      const settle = async () => {
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        await sleep(250);
      };
      const snap = async name => {
        // filling a field scrolls its column: start every shot from the top
        await page.evaluate(() => {
          for (const el of document.querySelectorAll('.sheet.open, .side')) el.scrollTop = 0;
        });
        await settle();
        await sleep(250);
        await page.screenshot({ path: path.join(dir, prefix + name + '.png') });
        count++;
        // the box that scrolls: the open sheet on a phone, the side column in two columns
        const box = await page.evaluate(() => {
          const el = [document.querySelector('.sheet.open'), document.querySelector('.side')].find(
            e => e && getComputedStyle(e).overflowY === 'auto' && e.scrollHeight > e.clientHeight + 1
          );
          if (!el) return 0;
          el.dataset.shotBox = '1';
          return Math.ceil((el.scrollHeight - el.clientHeight) / (el.clientHeight - 40)); // screenfuls left, overlapping by 40 px
        });
        for (let i = 1; i <= box; i++) {
          await page.evaluate(i => {
            const el = document.querySelector('[data-shot-box]');
            el.scrollTop = i * (el.clientHeight - 40);
          }, i);
          await settle();
          await page.screenshot({ path: path.join(dir, `${prefix}${name}-${i + 1}.png`) });
          count++;
        }
        if (box)
          await page.evaluate(() => {
            const el = document.querySelector('[data-shot-box]');
            el.scrollTop = 0;
            delete el.dataset.shotBox;
          });
      };
      const sheet = async name => {
        if ((await page.getAttribute('#tab-' + name, 'aria-expanded')) !== 'true') await page.click('#tab-' + name);
      };
      try {
        await page.goto(url + (hash ? '#' + hash : ''));
        await page.waitForSelector('#court g.puck');
        await page.evaluate(() => document.fonts.ready);
        await run({ page, snap, sheet, settle });
      } catch (e) {
        failed.push(`${prefix}${scene}: ${String(e?.message || e).split('\n')[0]}`);
      }
      await ctx.close();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await browser.close();
  console.log(`${count} screenshots in ${path.relative(root, dir) || dir}`);
  for (const f of failed) console.log('FAILED  ' + f);
  if (failed.length) process.exit(1);
}

async function compare(dirA, dirB) {
  const pngs = d => new Set(fs.readdirSync(d).filter(f => f.endsWith('.png')));
  const A = pngs(dirA),
    B = pngs(dirB);
  const out = path.join(dirB, 'diff');
  fs.rmSync(out, { recursive: true, force: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  let same = 0;
  const diffs = [],
    noise = [];
  for (const f of [...A].sort()) {
    if (!B.has(f)) {
      diffs.push(`missing in ${dirB}: ${f}`);
      continue;
    }
    const x = fs.readFileSync(path.join(dirA, f)),
      y = fs.readFileSync(path.join(dirB, f));
    if (x.equals(y)) {
      same++;
      continue;
    }
    // decode both in the browser and count the pixels that differ; the diff image shows them in red over a faded copy
    const r = await page.evaluate(
      async ([x, y, noise]) => {
        const load = src =>
          new Promise((ok, no) => {
            const i = new Image();
            i.onload = () => ok(i);
            i.onerror = no;
            i.src = 'data:image/png;base64,' + src;
          });
        const [ia, ib] = await Promise.all([load(x), load(y)]);
        if (ia.width !== ib.width || ia.height !== ib.height) return { size: `${ia.width}x${ia.height} vs ${ib.width}x${ib.height}` };
        const c = document.createElement('canvas');
        c.width = ia.width;
        c.height = ia.height;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(ia, 0, 0);
        const da = g.getImageData(0, 0, c.width, c.height);
        g.drawImage(ib, 0, 0);
        const db = g.getImageData(0, 0, c.width, c.height);
        let n = 0,
          big = 0,
          x0 = 1e9,
          y0 = 1e9,
          x1 = -1,
          y1 = -1;
        for (let p = 0; p < da.data.length; p += 4) {
          let d = 0;
          for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(da.data[p + k] - db.data[p + k]));
          if (d) {
            n++;
            if (d > noise) big++;
            const i = p / 4,
              px = i % c.width,
              py = (i / c.width) | 0;
            x0 = Math.min(x0, px);
            y0 = Math.min(y0, py);
            x1 = Math.max(x1, px);
            y1 = Math.max(y1, py);
            db.data[p] = 255;
            db.data[p + 1] = 0;
            db.data[p + 2] = 0;
            db.data[p + 3] = 255;
          } else db.data[p + 3] = 60;
        }
        g.clearRect(0, 0, c.width, c.height);
        g.putImageData(db, 0, 0);
        return { n, big, box: n ? [x0, y0, x1, y1] : null, png: n ? c.toDataURL('image/png').split(',')[1] : null };
      },
      [x.toString('base64'), y.toString('base64'), NOISE]
    );
    if (r.size) diffs.push(`${f}: size ${r.size}`);
    else if (!r.n)
      same++; // same pixels, different PNG bytes
    else {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, f), Buffer.from(r.png, 'base64'));
      const where = `in x ${r.box[0]}-${r.box[2]}, y ${r.box[1]}-${r.box[3]}`;
      if (r.big) diffs.push(`${f}: ${r.n} pixels differ, ${where}`);
      else noise.push(`${f}: ${r.n} pixels within ${NOISE} levels, ${where}`);
    }
  }
  for (const f of B) if (!A.has(f)) diffs.push(`only in ${dirB}: ${f}`);
  await browser.close();
  console.log(`${same} of ${A.size} screenshots identical, ${noise.length} with anti-aliasing noise only, ${diffs.length} different`);
  for (const d of noise) console.log('NOISE ' + d);
  for (const d of diffs) console.log('DIFF  ' + d);
  if (diffs.length) process.exit(1);
}

if (mode === 'shoot' && a) await shoot(path.resolve(a));
else if (mode === 'compare' && a && b) await compare(path.resolve(a), path.resolve(b));
else {
  console.log('usage: node test/screens.mjs shoot <dir> | compare <dirA> <dirB>');
  process.exit(2);
}
