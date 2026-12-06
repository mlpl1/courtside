---
name: add-browser-check
description: Use when adding, renaming or removing a check in test/render.mjs (the Playwright browser suite), when test/browser-baseline.json needs a new entry, or when the browser CI job reports a NEW FAILURE or MISSING check.
---

# Adding a browser check

`test/render.mjs` is a plain `playwright` script, not `@playwright/test`: sections (`if (want('x')) await section('x', async () => …)`) call `check(name, ok, detail)`. CI runs it on the built page and `test/diff-results.mjs` compares the results with `test/browser-baseline.json` **by check name**: a check that passed there and fails now fails the job; a check not in the baseline is not watched at all.

## Steps

1. **Write the check** in the section it belongs to, or in a new section whose name no other section contains (`node test/render.mjs <word>` runs every section whose name includes `<word>`). Open a fresh page with `open(...)` when the check needs a known starting state. Take expected texts from the catalogs with `format(lang, key)`, never typed in by hand.
2. **The name is the check's identity.** Make it a sentence that says what must be true, unique in the suite. Renaming a check later shows the old name as MISSING and the new one as unwatched until the baseline is updated.
3. **Guard loops over patterns.** A check that loops over keys, selectors or elements found by a pattern passes when the pattern finds nothing. Check the count too, e.g. `check('…', keys.length > 0 && keys.every(ok), …)`.
4. **See it fail on a broken page, without touching the repo's build.** Break the feature with one small edit in `src/`, build, copy the page out, undo the edit, rebuild:
   ```
   npm run build && cp dist/index.html "$SCRATCH/broken.html"   # with the feature broken in src/
   # undo the edit, then:
   npm run build                                                 # dist/ back to the real code
   PAGE="$SCRATCH/broken.html" LABEL=broken node test/render.mjs <word>   # the new check must FAIL
   node test/render.mjs <word>                                   # and PASS on the real build
   ```
   The `offline` section serves the folder that holds `PAGE` over http (service workers need it), so for its checks copy the whole build instead: `cp -r dist "$SCRATCH/broken"` and `PAGE="$SCRATCH/broken/index.html"`. A break in a file Vite copies as it is (`src/app/public/sw.js`, the manifest) can be made in the copy directly.
   `$SCRATCH` is any folder outside the repo (the session scratchpad). `LABEL` keeps the run's output out of `shots/board/`. Undo the break by hand. Use `git restore <file>` only if that file had no other uncommitted changes, never on all of `src/`: it would also drop the feature you are testing. Then `git diff` must show no trace of the break.
5. **Run the whole suite and add the new results to the baseline:**
   ```
   npm run build && npm run render
   ```
   Copy the new entries (`name`, `ok`, `detail`) from `shots/board/results.json` into `test/browser-baseline.json` (1-space indent, any position; only `name` and `ok` are compared). Renamed checks: replace the old entry. Removed checks: delete it.
6. **Compare:** `node test/diff-results.mjs test/browser-baseline.json shots/board/results.json` must print `no new failures` and no MISSING line.
7. **In the commit message or PR:** say how many checks were added and that each one failed on a broken page.
