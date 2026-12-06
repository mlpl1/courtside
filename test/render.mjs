// Render and behaviour checks in a real browser (Chromium through Playwright).
// Run: node test/render.mjs [section]   -> prints one line per check, writes screenshots and results.json to shots/<LABEL>/, exits 1 on any failure.
// The CI gate is test/check-results.mjs: every check passes, and the run has exactly the checks in test/browser-checks.json.
// Env: PAGE (HTML file to test, default dist/index.html), LABEL (output folder name, default board), CHROME_PATH (browser to use instead of Playwright's Chromium).
// Each section is a file in test/browser/ (its name with dashes, e.g. "press and glide" -> press-and-glide.mjs); the shared helpers are in test/browser/lib.mjs.
import path from 'node:path';
import fs from 'node:fs';
import { browser, results, section, shots } from './browser/lib.mjs';

// in this order; a new section goes into this list and gets its own file
const SECTIONS = [
  'phone light',
  'quiz',
  'quiz keyboard',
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
  'offline'
];

// node test/render.mjs contrast   -> runs only the sections whose name contains that word
const only = process.argv[2] || '';
for (const name of SECTIONS) if (!only || name.includes(only)) await section(name, (await import(`./browser/${name.replaceAll(' ', '-')}.mjs`)).default);

await browser.close();
fs.writeFileSync(
  path.join(shots, 'results.json'),
  JSON.stringify(
    { only, results: results.map(({ name, section, ok, detail }) => ({ name, section, ok, detail })) }, // only: the section filter, '' for a full run
    null,
    1
  )
);
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
