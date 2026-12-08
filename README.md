<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/readme-dark.png">
    <img src="docs/img/readme-light.png" alt="courtside" width="420">
  </picture>
</p>

<p align="center">
  A volleyball rotation board for a 5-1 team, for the bench and the training hall.<br>
  <a href="https://mlpl1.github.io/courtside/"><b>Open the board</b></a> · works offline · installs as an app · English and Italian
</p>

## What it does

- **A top-down half court** with your six players and the libero: drag them anywhere, on a phone or a laptop.
- **A live overlap check**, judged by the feet as the rules say: the board tells you at once whether a formation
  is legal at the service hit, and which two players are out of order.
- **Rally animations** from the whistle through pass, set, attack and defence, for a rally start, their attack or a
  free ball, in every rotation, each moment explained in a sentence.
- **Score and rotation tracking** through a set, with the libero and the serve following the score.
- **A quiz** that asks where a player stands, at the whistle or on a block call, to learn the rotations and the calls by heart.
- **Game plans**: keep several plans, one per opponent or training focus, each with its own attack lanes and the
  block call it uses against each attack; switch between them in a tap.
- **Block calls**: the team's calls (0, 1, 5…) with where everyone stands against each attack; each plan picks its
  call.
- **Setup codes**: send your names, formations and every game plan to another phone as a short code.
- **A link for the team**: a view-only link to the game plans; each teammate picks who they are and sees their own
  spot ringed, but can't change the plans.

## Install it

Open **https://mlpl1.github.io/courtside/** once with a connection; after that it opens without one, which helps
in gyms with weak Wi-Fi.

- **Android (Chrome):** menu ⋮ → **Install app** (or **Add to home screen**).
- **iPhone and iPad (Safari):** Share → **Add to Home Screen**.
- **Laptop (Chrome or Edge):** the install icon at the right of the address bar.

**Updates** arrive on their own: with a connection, every opening loads the latest version. When the network is
there but too slow to answer within 3 seconds, the board opens from the saved copy and the new version is ready
the next time.

**Your data** (names, formations, the score) stays on the device, in the browser. On an iPhone the installed app
keeps its own data, apart from Safari's: to carry a setup over, use **Team → Share this setup** in Safari and paste
the code in the app. The same code moves a setup to another phone.

## Rules it follows

- FIPAV / FIVB Regole di Gioco 2025-2028: rule 7.4 (only the receiving team must be in rotational order at the
  service hit; positions judged by the feet, level is legal), 7.5, 7.6 and 19.3.2.
- Team house rule: a middle blocker who rotates to zone 1 serves, stays on court and defends zone 5 while the team
  holds serve; the libero replaces him only after the serve is lost.

The tactical defaults (four passers, setter target, attack lanes, defence) are listed in the Rules tab and in
`docs/design.md`. Every formation, spot and lane can be changed on the board.

## Develop

Requires Node 22 or newer. Issues, labels, branches, pull requests, styles, icons and texts: see
[CONTRIBUTING.md](CONTRIBUTING.md).

```bash
npm install          # also fetches the Titillium Web font that gets inlined
npm run dev          # dev server at http://localhost:5173/, reloads on save (`npm run dev -- --host` to open it from a phone)
npm run build        # the site in dist/: index.html (the whole board), sw.js, the manifest and the icons
npm test             # type check, then the unit tests: rules, rotation, libero, simulated sets, setup codes, store, build
npm run render       # browser checks and screenshots in shots/board/ (Playwright)
npm run preview      # serves dist/ at http://localhost:4173/, with the service worker (the dev server has none)
```

`npm run render` uses Playwright's Chromium; run `npx playwright install chromium` once, or set `CHROME_PATH` to
another Chrome. `PAGE` picks the HTML file to check (its folder is served for the offline checks) and `LABEL` the
output folder. `node test/check-results.mjs` judges the last run the way CI does (see below).
`node test/screens.mjs shoot <dir>` and `compare <dirA> <dirB>` check that a styling change leaves every view
looking the same (see [Styles](CONTRIBUTING.md#styles)).

**Where things are:**

| Path                | What                                                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/`         | the rules, rally scripts, match logic and setup codes (plain JavaScript, typed by `src/core.d.ts`)                                 |
| `src/app/`          | the board, in SolidJS and TypeScript                                                                                               |
| `src/app/i18n/`     | the texts, one folder per language (see [Texts and languages](CONTRIBUTING.md#texts-and-languages))                                |
| `src/app/public/`   | copied as they are next to the page: the service worker, the manifest and the icons                                                |
| `src/styles.css`    | the look: colour tokens, reset, court, sheet text; Tailwind utilities style the components                                         |
| `scripts/icons.mjs` | draws the app icon and the header above                                                                                            |
| `test/`             | unit tests (`*.test.js`), the browser suite (`render.mjs` runs the sections in `browser/`) and the screenshot tool (`screens.mjs`) |

The built site is not committed: GitHub builds it.

## Publish on GitHub Pages

`.github/workflows/pages.yml` runs two jobs on every pull request and every push to `main`:

- `test`: Biome, `npm test` and `npm run build`.
- `browser`: the browser suite (`npm run render`) in Playwright's Chromium, judged by `test/check-results.mjs`:
  every check must pass, and the run must have exactly the checks listed in `test/browser-checks.json`. A failing
  check, a crashed section, a listed check that did not run and a check missing from the list all fail the job.
  Screenshots and `results.json` are attached to the run as the `browser-suite` artifact.

On `main`, once both pass, it publishes `dist/` to GitHub Pages. Pages source: Settings → Pages → Source →
**GitHub Actions**.

After adding, renaming or removing a check on purpose, run the suite and `node test/check-results.mjs --write`, which
puts the run's check names into `test/browser-checks.json`; commit it with the change. It refuses while any check
fails. After a run of one section (`node test/render.mjs contrast`) both commands look only at the sections that ran.
The sections run at the same time, each in its own process (as many as the machine has cores, up to 6); `JOBS=1`
runs them one after another.

## Credits

Font: Titillium Web, Accademia di Belle Arti di Urbino, SIL Open Font License 1.1.
Icons: [Lucide](https://lucide.dev), Lucide Contributors, ISC License.
