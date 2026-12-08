// Render and behaviour checks in a real browser (Chromium through Playwright).
// Run: node test/render.mjs [section]   -> prints one line per check, writes screenshots and results.json to shots/<LABEL>/, exits 1 on any failure.
// The CI gate is test/check-results.mjs: every check passes, and the run has exactly the checks in test/browser-checks.json.
// Env: PAGE (HTML file to test, default dist/index.html), LABEL (output folder name, default board), CHROME_PATH (browser to use instead of Playwright's Chromium).
// Each section is a file in test/browser/ (its name with dashes, e.g. "press and glide" -> press-and-glide.mjs); the shared helpers are in test/browser/lib.mjs.
// Sections run at the same time, each in its own process with its own browser; JOBS sets how many (JOBS=1: one after another, in this process).
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// in this order; a new section goes into this list and gets its own file
const SECTIONS = [
  'phone light',
  'quiz',
  'quiz keyboard',
  'quiz calls',
  'laptop',
  'sheet taps',
  'sizes',
  'text fits',
  'contrast',
  'theme',
  'storage',
  'focus',
  'names',
  'keys',
  'name field',
  'reduced motion',
  'resize',
  'breakpoints',
  'rapid',
  'load',
  'drag',
  'probe',
  'placeholders',
  'press and glide',
  'plans',
  'player',
  'calls',
  'offline'
];
// started first when running in parallel, so that the longest sections do not start last and make the run longer
const SLOWEST = ['phone light', 'placeholders', 'laptop', 'sizes', 'contrast', 'text fits', 'press and glide', 'offline'];

const self = fileURLToPath(import.meta.url);
const shots = path.join(path.dirname(path.dirname(self)), 'shots', process.env.LABEL || 'board');
const fileOf = name => `./browser/${name.replaceAll(' ', '-')}.mjs`;
const summary = results => {
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  return failed.length ? 1 : 0;
};
const writeResults = (file, only, results) =>
  fs.writeFileSync(
    file,
    JSON.stringify({ only, results: results.map(({ name, section, ok, detail }) => ({ name, section, ok, detail })) }, null, 1) // only: the section filter, '' for a full run
  );

// node test/render.mjs contrast   -> runs only the sections whose name contains that word
// node test/render.mjs --section "press and glide"   -> exactly that section (how the parallel run starts each one)
const exact = process.argv[2] === '--section';
const only = exact ? '' : process.argv[2] || '';
const chosen = exact ? SECTIONS.filter(n => n === process.argv[3]) : SECTIONS.filter(n => !only || n.includes(only));
if (!chosen.length) {
  console.log(`no section matches "${exact ? process.argv[3] : only}"`);
  process.exit(1);
}
const jobs = exact ? 1 : Math.min(chosen.length, Math.max(1, Math.floor(+process.env.JOBS) || Math.min(os.availableParallelism(), 6)));

if (jobs === 1) {
  const { browser, results, section } = await import('./browser/lib.mjs');
  for (const name of chosen) await section(name, (await import(fileOf(name))).default);
  await browser.close();
  writeResults(process.env.RESULTS_FILE || path.join(shots, 'results.json'), only, results);
  process.exit(summary(results));
}

// Parallel: one child process per section. Each prints its PASS/FAIL lines and writes its results to a file of its own;
// the lines are shown section by section in the usual order, and the results are put together into results.json.
// A child that dies without writing its file is reported as a crashed section, so the gate also lists its checks as MISSING.
fs.mkdirSync(shots, { recursive: true });
const parts = fs.mkdtempSync(path.join(os.tmpdir(), 'courtside-render-'));
const queue = [...chosen].sort((a, b) => (SLOWEST.includes(b) ? 1 : 0) - (SLOWEST.includes(a) ? 1 : 0) || SLOWEST.indexOf(a) - SLOWEST.indexOf(b));
const done = new Map(); // name -> { out, results, secs }
let shown = 0;
const show = () => {
  while (shown < chosen.length && done.has(chosen[shown])) {
    const d = done.get(chosen[shown++]);
    process.stdout.write(d.out);
  }
};
function run(name) {
  const file = path.join(parts, name.replaceAll(' ', '-') + '.json'),
    t0 = Date.now();
  return new Promise(resolve => {
    const child = spawn(process.execPath, [self, '--section', name], { env: { ...process.env, RESULTS_FILE: file }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '',
      err = '';
    child.stdout.on('data', d => {
      out += d;
    });
    child.stderr.on('data', d => {
      err += d;
    });
    child.on('close', (code, signal) => {
      let results = null;
      try {
        results = JSON.parse(fs.readFileSync(file, 'utf8')).results;
      } catch {}
      out = out.replace(/\n\d+\/\d+ checks passed\n$/, '\n'); // the child's own count; the run's total is printed at the end
      if (!results) {
        const detail = `the section's process ended (${signal || 'exit ' + code}) without results: ${err.trim().split('\n').at(-1) || 'no message'}`.slice(
          0,
          200
        );
        results = [{ name: `${name}: section crashed`, section: name, ok: false, detail }];
        out += `FAIL  ${name}: section crashed   -> ${JSON.stringify(detail)}\n`;
      }
      done.set(name, { out, results, secs: (Date.now() - t0) / 1000 });
      show();
      resolve();
    });
  });
}
const workers = Array.from({ length: jobs }, async () => {
  while (queue.length) await run(queue.shift());
});
await Promise.all(workers);
fs.rmSync(parts, { recursive: true, force: true });
const results = chosen.flatMap(n => done.get(n).results);
writeResults(path.join(shots, 'results.json'), only, results);
const slow = [...done].sort((a, b) => b[1].secs - a[1].secs).slice(0, 3);
console.log(`\n${jobs} at a time; slowest: ${slow.map(([n, d]) => `${n} ${d.secs.toFixed(0)} s`).join(', ')}`);
process.exit(summary(results));
