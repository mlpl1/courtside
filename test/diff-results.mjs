// Compare two browser-suite runs: node test/diff-results.mjs <old results.json> <new results.json>
// Exits 1 when a check that passed in the old run fails in the new one. Checks missing from the new run are
// printed for review: they count as a failure only if the check still makes sense for the new build.
import fs from 'node:fs';

const load = f => JSON.parse(fs.readFileSync(f, 'utf8'));      // [{ name, ok, detail }]

// Returns the names of checks that got worse, and the names of checks that are gone.
//   oldResults, newResults: arrays of { name, ok, detail }
//   -> { failures: string[], missing: string[] }
export function compare(oldResults, newResults) {
  const now = new Map(newResults.map(r => [r.name, r]));
  const failures = [], missing = [];
  for (const before of oldResults) {
    const after = now.get(before.name);
    if (!after) missing.push(before.name);                     // gone: a person decides whether it still makes sense
    else if (before.ok && !after.ok) failures.push(before.name); // worse than before
  }
  return { failures, missing };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [oldFile, newFile] = process.argv.slice(2);
  if (!oldFile || !newFile) { console.error('usage: node test/diff-results.mjs <old.json> <new.json>'); process.exit(2); }
  const newRun = load(newFile);
  const { failures, missing } = compare(load(oldFile), newRun);
  for (const name of missing) console.log('MISSING      ' + name + '   (review: does this check still make sense?)');
  for (const name of failures) {
    const r = newRun.find(x => x.name === name);
    console.log('NEW FAILURE  ' + name + (r && r.detail !== undefined ? '   -> ' + JSON.stringify(r.detail).slice(0, 300) : ''));
  }
  console.log(failures.length ? `\n${failures.length} new failure(s)` : 'no new failures');
  process.exit(failures.length ? 1 : 0);
}
