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
