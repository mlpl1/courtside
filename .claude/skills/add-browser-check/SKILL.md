---
name: add-browser-check
description: Use when adding, renaming or removing a check in the Playwright browser suite (test/render.mjs and the sections in test/browser/), when test/browser-checks.json needs updating, or when the browser CI job reports FAIL, MISSING or NOT LISTED.
---

# Adding a browser check

The browser suite is a plain `playwright` script, not `@playwright/test`. `test/render.mjs` runs the sections listed in its `SECTIONS`, in that order. Each section is a file in `test/browser/` named after it with dashes (`press and glide` → `press-and-glide.mjs`), whose default export calls `check(name, ok, detail)`. The helpers they share (`open`, `state`, `puck`, `touchDrag`, `check`, …) are in `test/browser/lib.mjs`. CI runs it on the built page and `test/check-results.mjs` judges the run against `test/browser-checks.json` (check names grouped by section): the job fails when a check fails (`FAIL`, a crashed section included), when a listed check did not run (`MISSING`) and when a passing check is not listed (`NOT LISTED`).

## Steps

1. **Write the check** in the section file it belongs to. For a new section, add a file and its name to `SECTIONS`, choosing a name no other section contains (`node test/render.mjs <word>` runs every section whose name includes `<word>`). Import what the file uses from `./lib.mjs`; Biome fails on a name that is not imported. Open a fresh page with `open(...)` when the check needs a known starting state. Take expected texts from the catalogs with `format(lang, key)`, never typed in by hand.
2. **The name is the check's identity.** Make it a sentence that says what must be true, unique in the suite. Renaming a check later shows the old name as MISSING and the new one as NOT LISTED until the list is written again (step 5).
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
5. **Run the whole suite and write the list:**
   ```
   npm run build && npm run render
   node test/check-results.mjs --write    # refuses while a check fails
   ```
   It puts the run's names into `test/browser-checks.json` for the sections that ran (all of them after a full run). Read its diff: only the checks you meant to add, rename or remove may change.
6. **Judge:** `node test/check-results.mjs` must end with `… checks, all listed and passing`.
7. **In the commit message or PR:** say how many checks were added and that each one failed on a broken page.
