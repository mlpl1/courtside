// Brings test/fixtures/texts.json in line with the catalogs, the way test/i18n.test.js renders them.
// Keeps the file's key order, appends new keys at the end of each language, drops keys that are gone,
// and prints every key it added, removed or changed, so the change can be checked against what was meant.
// Run from the repo root: node .claude/skills/add-text/update-golden.mjs
import fs from 'node:fs';
import { catalogs, format } from '../../../src/app/i18n/catalogs.ts';

const file = new URL('../../../test/fixtures/texts.json', import.meta.url);
const NUM = { n: 9, right: 9, total: 12, us: 25, them: 23, z: 4 }; // the same values as the golden-file test
const params = new Proxy({}, { get: (_, k) => (k in NUM ? NUM[k] : '<' + String(k) + '>'), has: () => true });

const old = JSON.parse(fs.readFileSync(file, 'utf8'));
const next = {};
for (const lang of ['en', 'it']) {
  const now = catalogs[lang];
  next[lang] = {};
  for (const k of Object.keys(old[lang])) {
    if (!(k in now)) {
      console.log(`${lang}  removed  ${k}`);
      continue;
    }
    const v = format(lang, k, params);
    if (v !== old[lang][k]) console.log(`${lang}  changed  ${k}: ${JSON.stringify(old[lang][k])} -> ${JSON.stringify(v)}`);
    next[lang][k] = v;
  }
  for (const k of Object.keys(now))
    if (!(k in old[lang])) {
      next[lang][k] = format(lang, k, params);
      console.log(`${lang}  added    ${k}: ${JSON.stringify(next[lang][k])}`);
    }
}
fs.writeFileSync(file, JSON.stringify(next, null, 1) + '\n');
