# Contributing

How work on the board is tracked. The README covers how to run, test and publish it.

## Issues

Open an issue from one of the forms. Blank issues are turned off.

- **Feature:** something new the board should do.
- **Task:** work that does not change what the board does, such as refactoring, tests, build or docs.
- **Bug:** something the board does wrong. It starts with `status/needs-repro`.

Feature and Task issues have these sections:

- **Problem**
- **Proposal**
- **Acceptance criteria:** testable `- [ ]` checks.
- **Out of scope**
- **Alternatives considered**
- **Notes**

When the work is done, each criterion is ticked with its evidence: the test that covers it, the run, or the commit.

## Labels

Every issue gets one or more `area/*` labels and one `priority/*` label at triage. `status/*` labels are temporary: remove them once they no longer apply.

| Label                      | Use it for                                                                      |
| -------------------------- | ------------------------------------------------------------------------------- |
| `area/core`                | Rules, rally scripts, match logic, setup codes (`src/core`)                     |
| `area/court`               | SVG court, animation engine, dragging (`src/app/court`)                         |
| `area/ui`                  | Controls, sheets, layout and styles                                             |
| `area/i18n`                | Texts and languages (`src/app/i18n`)                                            |
| `area/a11y`                | Keyboard, screen reader, contrast, reduced motion                               |
| `area/build`               | Vite build, CI, GitHub Pages deploy                                             |
| `area/tests`               | Unit tests, browser suite, test tooling                                         |
| `area/docs`                | README, design docs, plans                                                      |
| `priority/p0-urgent`       | Broken for users right now; do first                                            |
| `priority/p1-important`    | Next up                                                                         |
| `priority/p2-nice-to-have` | When there's time, or edge cases                                                |
| `status/needs-decision`    | Waiting for the owner's choice (approach, priority, scope); remove once decided |
| `status/needs-repro`       | Bug not reproduced yet; remove once it is                                       |
| `good first issue`         | Small and self-contained; GitHub shows it to newcomers                          |
| `help wanted`              | Open for anyone to pick up                                                      |

## Lint and format

[Biome](https://biomejs.dev) lints and formats the code, with the settings in `biome.jsonc`:

- `npm run lint` reports lint errors and unformatted code without changing anything; CI runs the same checks in the `test` job.
- `npm run format` formats everything and applies the safe lint fixes.
- **Turning a rule off:** do it in `biome.jsonc` with a comment saying why. To silence one place, put `// biome-ignore lint/<group>/<rule>: <reason>` on the line before it.
- **`git blame`:** the one-time formatting commit is listed in `.git-blame-ignore-revs`. GitHub skips it already; to skip it locally too, run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once.

## Styles

Components are styled with [Tailwind CSS](https://tailwindcss.com) v4 utilities; `src/styles.css` keeps what reads
better as CSS. The page supports Safari and iOS 15.4 and later, because Tailwind's utilities live in cascade layers.

**Utilities** style a component's own boxes: layout, spacing, size, colour, its pressed or open state
(`aria-pressed:`, `aria-expanded:`) and its look in each layout (`short:`, `wide:`).

**`styles.css`** keeps:

- the tokens (colours for light and dark), the base reset and the page grid (`.app`, `.stage`, `.side`, `.sheets`);
- the court drawing: SVG whose classes are set from code;
- the text inside sheets (`p`, `h3`, `.muted`, `.note`, lists): its rules depend on each other, such as the gap
  between two paragraphs;
- looks chosen by a state attribute with several values, such as the stage badge and the verdict by `data-state`;
- parts built from pseudo-elements or transitions: the sheet, the toast, the switches;
- the score bar, laid out with named grid areas that change with the layout.

Writing utilities:

- **Theme names:**
  - colours are the tokens: `bg-panel`, `text-muted`, `border-line`, `bg-ink text-ink-fg`, and so on;
  - text sizes are `text-xs` 13px, `text-sm` 13.5px, `text-md` 14px, `text-base` 14.5px, `text-lg` 15px and
    `text-xl` 20px (font size only);
  - radii are `rounded-sm` 7px, `rounded-md` 10px, `rounded-lg` 12px, `rounded-xl` 16px and `rounded-full`;
  - spacing steps are 4px, so `p-3` is 12px; an odd size goes in brackets (`gap-[5px]`).

  Tailwind's own colours, sizes and breakpoints are turned off.
- **Layouts:** `wide:` is the two-column layout and `short:` the short phone. Do not use `sm:` or `md:`: they are
  turned off, and their media query syntax needs Safari 16.4.
- **Write class lists out whole.** Tailwind finds classes by reading the source, so `'bg-' + colour` produces no CSS.
  Lists used by more than one component live in `src/app/look.ts` and `src/app/sheets/bits.tsx`.
- **One class per property in a list.** In `h-11 h-12`, the stylesheet's order decides which wins, not the list's.
  Give each variant its own whole list, as `btnClass` does.
- **Moving a rule to utilities:** move every rule that touches the class, short-phone and two-column ones included,
  and delete them from `styles.css`. A utility wins over any rule in `styles.css`, so a rule left behind that used to
  win stops applying.
- **Checking the look:** run `node test/screens.mjs shoot <dir>` on a build of `main` (`PAGE=<file>`) and on yours,
  then `node test/screens.mjs compare <mainDir> <yourDir>`. Every view must match, or each difference be explained.

### Icons

Icons come from [Lucide](https://lucide.dev/icons) through `unplugin-icons`, which turns each one into inline SVG at
build time, so only the icons used reach the page.

- **Adding one:** find its name on lucide.dev and import it as a component, such as
  `import IconPlay from '~icons/lucide/play'`. Use it as `<IconPlay class={ICON} aria-hidden="true" />`, inside a
  button that has an `aria-label`.
- **Size and style:** `ICON` (20px outline) and `ICON_FILLED` (20px, shapes filled, for play, pause and skip) are in
  `src/app/look.ts`. Lucide draws outlines with a 2px stroke; a smaller icon may need a heavier one
  (`[&_*]:stroke-[2.6]`, as the zone tag does).
- **Colour:** icons draw in `currentColor`, so they follow the text colour of their button.
- **Types:** `src/app/icons.d.ts` types the `~icons/*` imports for Solid 2.

The app icon (the volleyball on the home screen and in the tab) and the README header are drawn in code by
`scripts/icons.mjs`, in the board's colours. To change them, edit the script and run `node scripts/icons.mjs`: it
rewrites the SVG and PNG files in `src/app/public/` and `docs/img/` (rendered by Playwright's Chromium); commit them.

## Texts and languages

The texts live in one folder per language, `src/app/i18n/en/` (the source) and `src/app/i18n/it/`, with one file
per part of the board: `app` (title, tabs, shared buttons), `player` (codes and roles), `court`, `rally` (scenarios,
the moments of a rally and the sentence that explains each, attack lanes, the Rally sheet), `verdict` (badges, the
verdict on positions, drag hints), `score`, `team`, `quiz` and `rules`. Each file holds one group named like the
file, so every key starts with it. Components read the texts with `t()` from `src/app/text.ts`
([`@solid-primitives/i18n`](https://github.com/solidjs-community/solid-primitives/tree/main/packages/i18n)), which
follows the language in the store.

- **Add a text:** put it in its group in `en/<part>.ts`, then in `it/<part>.ts`; `npm test` fails until every
  language has it. Groups are nested objects and the key is the path: `stage: { pass: 'Pass' }` in `rally.ts` is
  `t('rally.stage.pass')`. A name is a text or a group, never both: next to `rally.explain.over.mb`, the plain text
  is `rally.explain.over.base`, not `rally.explain.over`. Screen-reader labels go in the part's `aria` group. Use a
  text as `t('my.key')`, or `t('my.key', { name })` with `{name}` in the text. Keys built from parts are template
  literals over typed values, e.g. ``t(`rally.stage.${st}`)`` with `st: StageId`, so they are checked too; a
  group on its own, like `t('rally.stage')`, does not compile.
- **Add a part:** add the file to both folders and to both `index.ts` files.
- **A text with a count:** make the entry a function that calls `plural()` from `src/app/i18n/fill.ts`, as
  `verdict.more` does; its parameters are then typed. Give the language's plural forms (`one`, `other`).
- **Add a language:** copy `src/app/i18n/it/` to `src/app/i18n/<code>/` and translate it (each file is typed
  against the English one); register it in `src/app/i18n/catalogs.ts` (flattened in `catalogs`, and its Intl locale
  in `LOCALES`); add the code to `Lang` in `src/core.d.ts` and to the saved-language check in `src/core/setup.js`;
  list it in the language choice in `src/app/sheets/Rules.tsx`. The type check lists every text still missing. The
  language button cycles through `LANGS`, and a browser set to the new language picks it up on its own.

`test/i18n.test.js` checks both catalogs, the plural forms and every text against `test/fixtures/texts.json`; the
browser suite checks that no `{placeholder}` is left on screen in either language.

## Agent skills

Instructions for coding agents (Claude Code and others) live in `.claude/skills/`. An agent loads a skill when its description matches the task.

| Skill                   | For                                                                                                 | Source                     |
| ----------------------- | --------------------------------------------------------------------------------------------------- | -------------------------- |
| `add-text`              | adding or changing a text in both languages; `update-golden.mjs` updates `test/fixtures/texts.json` | ours                       |
| `add-browser-check`     | adding a check to `test/render.mjs` and to the baseline                                             | ours                       |
| `fixing-accessibility`  | keyboard, focus, names and announcements                                                            | `ibelick/skills`           |
| `web-design-guidelines` | reviewing UI code against a list of interface rules                                                 | `vercel-labs/agent-skills` |
| `emil-design-eng`       | animation, easing, drag and press feedback                                                          | `emilkowalski/skills`      |

- **Our skills:** edit them like any other file.
- **Installed skills:** don't edit them. `skills-lock.json` pins each one to a commit and a hash of its files, and Biome leaves their Markdown alone so the hash stays valid. Their examples are often React: read them as ideas, not code to copy.
- **Restore** (a fresh clone has them already; this repairs a changed copy): `DISABLE_TELEMETRY=1 npx skills install --frozen-lockfile -a claude-code`. Without `-a`, the CLI also links the skills into every other agent it finds on the machine. It keeps its own copy in `.agents/`, which git ignores.
- **Update:** `DISABLE_TELEMETRY=1 npx skills check` lists newer versions. Before `npx skills update <name>`, read what changed in the source between the two commits; commit the new files with `skills-lock.json`.
- **Adding one:** read every file it ships before installing. Leave it out if it runs or downloads code, fetches its rules at run time, sends telemetry, or tells the agent to commit, push, open pull requests or add attribution. Install with `DISABLE_TELEMETRY=1 npx skills add <source> --skill <name> -a claude-code --copy -y`, try it once on a real task here, and remove it if it finds nothing.

## Branches, commits and pull requests

- **Branch:** start from the issue, with `gh issue develop <N> --name <type>/<N>-<slug> --base main`, for example `fix/8-name-field-spaces`. The branch is then linked to the issue.
- **Commits:** follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, with an optional scope such as `fix(team):`.
- **Pull request:** open it early as a draft. The template starts it with `Closes #N`, so merging closes the issue.
- **Before merging:** `test` and `browser` must pass. `main` only takes changes through pull requests; the owner can push small fixes directly.
- **Browser checks:** a new or renamed browser check goes into `test/browser-baseline.json`. CI compares every run with that baseline, so a check that is not in it is not watched.

## Dependency updates

Dependabot (`.github/dependabot.yml`) checks npm packages and GitHub Actions every Monday:

- **Grouped updates:** minor and patch updates arrive as one pull request per ecosystem.
- **Major updates:** each one gets its own pull request. Read the release notes before merging.
- **Security updates:** they arrive as soon as an advisory is published.

Every update pull request runs `test` and `browser` like any other. Merge it when both pass.

When a Playwright update changes browser-suite results:

- **A check fails:** it shows as a new failure. Find out whether the page or the check is wrong before merging.
- **Results change but nothing fails:** refresh `test/browser-baseline.json` from that pull request's `browser-suite` artifact, and commit it to the same branch.
