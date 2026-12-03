# Courtside Rotation Board

An interactive volleyball rotation board for a 5-1 team: a top-down half court with draggable players, a live overlap check judged by the feet, rally animations, score and rotation tracking, an Italian/English switch and a quiz. It is one self-contained HTML page that works offline on a phone or a laptop.

## Use it

**Live:** https://mlpl1.github.io/courtside/

To use it offline, save the page from the live site (or build it, see below) and open the file in a browser. Names, formations and the score are kept in that browser only. To move a setup to another phone, use **Team → Share this setup** and paste the code on the other device.

## Rules it follows

- FIPAV / FIVB Regole di Gioco 2025-2028: rule 7.4 (only the receiving team must be in rotational order at the service hit; positions judged by the feet, level is legal), 7.5, 7.6 and 19.3.2.
- Team house rule: a middle blocker who rotates to zone 1 serves, stays on court and defends zone 5 while the team holds serve; the libero replaces him only after the serve is lost.

The tactical defaults (four passers, setter target, attack lanes, defence) are listed in the Rules tab and in `docs/design.md`. Every formation, spot and lane can be changed on the board.

## Develop

Requires Node 22 or newer.

```bash
npm install          # also fetches the Titillium Web font that gets inlined
npm run dev          # dev server at http://localhost:5173/, reloads on save (`npm run dev -- --host` to open it from a phone)
npm run build        # Vite writes the whole site to dist/index.html
npm test             # type check, then the unit tests: rules, rotation, libero, simulated sets, setup codes, store, build
npm run render       # browser checks and screenshots in shots/board/ (Playwright)
```

`npm run render` uses Playwright's own Chromium; run `npx playwright install chromium` once, or set `CHROME_PATH`
to another Chrome. `PAGE` picks the HTML file to check and `LABEL` the output folder. To compare a run with the CI
baseline: `node test/diff-results.mjs test/browser-baseline.json shots/board/results.json`.

Source: `src/core/` holds the rules, rally scripts, match logic, setup codes and texts (plain JavaScript, typed by
`src/core.d.ts`); `src/app/` the board, in SolidJS and TypeScript; `src/styles.css` the look. The built page is not
committed: GitHub builds it (see below).

## Publish on GitHub Pages

`.github/workflows/pages.yml` runs two jobs on every pull request and every push to `main`:

- `test`: `npm ci`, `npm test` and `npm run build`.
- `browser`: the browser suite (`npm run render`) in Playwright's Chromium, compared with
  `test/browser-baseline.json`. A check that passes in the baseline and fails now fails the job. Screenshots and
  `results.json` are attached to the run as the `browser-suite` artifact.

On `main`, once both pass, it publishes `dist/` to GitHub Pages. Pages source: Settings → Pages → Source →
**GitHub Actions**.

The baseline is recorded on CI, not locally, because text layout depends on the machine's fonts. To refresh it
after a change that adds, renames or fixes checks: open the latest green run on `main`, download its
`browser-suite` artifact, copy its `results.json` over `test/browser-baseline.json`, and commit it.

## Credits

Font: Titillium Web, Accademia di Belle Arti di Urbino, SIL Open Font License 1.1.
