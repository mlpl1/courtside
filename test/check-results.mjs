// The browser suite's gate: node test/check-results.mjs [results.json] [--write]
// A run passes when every check in it passed and it has exactly the checks listed in test/browser-checks.json for the
// sections that ran. A crashed section fails twice over: its "section crashed" check fails and its other checks are missing.
// --write puts the run's checks into the list instead, for a check added, renamed or removed on purpose.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const LIST = path.join(root, 'test', 'browser-checks.json');

// The sections a run should have covered: every listed one for a full run, the ones whose name contains the filter
// otherwise (the same rule as render.mjs), plus any section that ran without being listed yet.
//   list: { [section]: string[] }, run: { only: string, results: [{ name, section, ok }] }
function covered(list, run) {
  const sections = Object.keys(list).filter(s => !run.only || s.includes(run.only));
  for (const r of run.results) if (!sections.includes(r.section)) sections.push(r.section);
  return sections;
}

// -> { failed, missing, unlisted }: names of checks that failed, listed checks the run does not have, and passing
// checks the list does not have.
export function judge(list, run) {
  const names = new Set(run.results.map(r => r.name));
  const listed = new Set(covered(list, run).flatMap(s => list[s] || []));
  return {
    failed: run.results.filter(r => !r.ok).map(r => r.name),
    missing: [...listed].filter(n => !names.has(n)),
    unlisted: run.results.filter(r => r.ok && !listed.has(r.name)).map(r => r.name)
  };
}

// The list with the covered sections replaced by what the run has. Sections keep their place; new ones go at the end;
// a covered section the run no longer has is dropped.
export function listFrom(list, run) {
  const sections = covered(list, run),
    out = {};
  for (const s of [...Object.keys(list), ...sections]) {
    if (s in out) continue;
    const names = sections.includes(s) ? run.results.filter(r => r.section === s).map(r => r.name) : list[s];
    if (names.length) out[s] = names;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const file = args.find(a => !a.startsWith('--')) || path.join(root, 'shots', 'board', 'results.json');
  const run = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(run.results) || run.results.some(r => typeof r.section !== 'string')) {
    console.error(`${file} has no sections: run the browser suite again (npm run render)`);
    process.exit(2);
  }
  const list = fs.existsSync(LIST) ? JSON.parse(fs.readFileSync(LIST, 'utf8')) : {};
  const { failed, missing, unlisted } = judge(list, run);

  if (args.includes('--write')) {
    if (failed.length) {
      console.error(`${failed.length} check(s) failed: fix them before writing the list`);
      process.exit(1);
    }
    fs.writeFileSync(LIST, JSON.stringify(listFrom(list, run), null, 2) + '\n');
    console.log(`test/browser-checks.json: ${unlisted.length} added, ${missing.length} removed`);
    process.exit(0);
  }

  for (const name of failed) {
    const r = run.results.find(x => x.name === name);
    console.log('FAIL        ' + name + (r.detail !== undefined ? '   -> ' + JSON.stringify(r.detail).slice(0, 300) : ''));
  }
  for (const name of missing) console.log('MISSING     ' + name);
  for (const name of unlisted) console.log('NOT LISTED  ' + name);
  if (missing.length || unlisted.length)
    console.log('\nA check added, renamed or removed on purpose: node test/check-results.mjs --write, then commit test/browser-checks.json');
  const bad = failed.length + missing.length + unlisted.length;
  console.log(bad ? `\n${bad} problem(s)` : `${run.results.length} checks, all listed and passing`);
  process.exit(bad ? 1 : 0);
}
