# Game plans and a player view

Status: design, waiting for approval. Built in four steps; steps 1 and 2 are designed in full here, steps 3 and 4 get a short design of their own when they come up (what the first two teach us changes them).

## Why

The board's owner sets up the team on it and wants the teammates to use it too, to learn:

- where they stand in each rotation (receive, serve, base);
- the strategy, which depends on the opponent or on what the training is about.

What changes from one opponent to the next is mostly the defence (who covers the tip, how the block sets up) and the calls:

- **Block calls**: the middle blocker calls the type of block with a number (the team uses 0, 1 and 5: 0 straight on the ball, 1 and 5 shifted to one side or the other). What the numbers mean is the team's own convention, so the board must not hard-code it: a block call is a name plus where everyone goes.
- **Setter calls**: the hand sign the setter shows so the hitters know which attack is coming, i.e. who approaches where and who gets the ball.

Each player wants to see both their own spot and the whole team.

## Goals

- Several **game plans** side by side ("vs Team A", "training: tip coverage"), one of them open at a time.
- A **player view**: a teammate opens a link, gets the plans read-only, says who they are, and sees their own puck stand out.
- **Block calls** in a plan: for each call, the defence against their left, middle and right attack, with explanations that follow the spots (step 3).
- **Setter calls** in a plan: a named attack plan per rotation, with the sign described in words (step 4).

## Non-goals

- Live sync, accounts or a server. Plans travel as a link, like the setup does today.
- Attack tempo (quick in front, quick behind, slide, high ball). Attacks stay left / middle / right / pipe / zone 1; tempo can come later.
- Pictures of the hand signs. A sign is described in words.
- Several editors. One person edits; everyone else reads.
- A squad list beyond the 7 spots on the board.

## Anti-goals (would make it a failure even if it works)

- A teammate moves a spot by accident and learns something wrong.
- The explanation under the court says one thing while the pucks show another.
- The owner's current setup is lost or changed by the upgrade.
- A teammate can't tell which plan, or which version of it, they are looking at.

## Constraints

- Single-file page, no server, data in `localStorage` (`vrb3`), works offline.
- Every text in English and Italian (`src/app/i18n/`, golden-file test; use the `add-text` skill).
- Existing links and codes (`#vrb1…`) keep working.
- Browser checks are listed in `test/browser-checks.json` (use the `add-browser-check` skill).

## Approaches considered

How plans get from the owner to the teammates:

1. **A link, as today (chosen).** Share puts the team and all plans in the address; the teammate opens it. Updates are a new link; the banner shows the plan names and the date they were shared, so an old link is recognisable. No server, offline, nothing public. Costs: every update is a new message; the link grows with the plans.
2. **Plans published with the site.** The owner saves the plans into the repo and the deploy publishes them at a fixed address that always has the latest. One link forever, but every change is a commit, and player names would be public. Kept open for later: a plan is the same package in 1 and 2, so this is an addition, not a rebuild.
3. **An online database with live sync.** Dropped: accounts, keys and a service to run, against the board's no-server, offline design, for a single editor.

What belongs to a plan (decided: **B**):

- A. Each plan a full copy of everything. Simple, but a fix to the receive formation has to be made in every plan.
- **B. Team-wide formations, plans hold the calls (chosen).** Matches what changes between opponents; a fix to receive applies everywhere.
- C. B plus per-plan overrides of formations. Most flexible, most to keep track of; can be added later if needed.

## What is the team's and what is the plan's

| Team (one, shared by all plans)                                                         | Plan (each has its own)                                                                                    |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| player names, rules (libero, libero zone, serve mode)                                   | name, date last changed                                                                                    |
| receive and serve formations (`wf`)                                                     | defence spots, by attack side (`defR/defC/defL.*`); in step 3 a list of block calls, each with its own set |
| base, free ball, attack cover, approach and hit spots, pass target (`pat` minus `def*`) | attack lanes per rotation (`lanes`); in step 4 a list of setter calls, each with its own set               |
| the live match, the view, the language (device-only, never shared)                      |                                                                                                            |

## Step 1: room for several plans

**What the owner sees.** In the Team sheet, a "Game plans" block: the open plan's name, a list to switch plans, and New (a copy of the open plan), Rename, Delete (not the last one). The open plan's name also shows somewhere on the board, so it is always clear which plan the pucks follow (placement is the builder's call; it must fit the phone layout). Switching a plan glides the pucks to the new spots like any other change.

**The stored data.** The saved object gets a version that is actually read:

```js
{
  v: 2,
  lang, names, set, wf, match, view,   // as today
  pat,                                 // team spots: everything except def*
  plans: [{ id, name, at, def, lanes }], // def: { 'defR.FL': [x, y], ... } overrides; lanes: as today
  plan: id                             // the open one
}
```

- `sanitizeStore` gets an upgrade step: a `v: 1` (or missing `v`) object becomes `v: 2` with one plan named after the default ("My plan" / "Il mio piano"), holding the old `def*` spots and `lanes`. Nothing the owner set up changes on the court. A test loads a saved v1 object and checks the board looks the same before and after.
- The core reads defence spots and lanes through the open plan (`VB.anchor` for `def*` keys, `VB.lanes`), so the rest of the core keeps asking the same questions.
- Plan ids are short and stable (they are what `plan` points to and what the link carries); names are capped like player names.

**The link.** A new code version, `vrb2`, carries the team and every plan, plus the open plan. `vrb1` codes still load (as one plan). A board that only knows `vrb1` already says "this code comes from a newer board". The `ANCHOR_KEYS` order rule stays: append, never reorder.

Loading a link still replaces everything shared (team and plans) after the banner asks; the live match, view and language stay.

**The defence sentence until step 3** (decided). The fixed text in `explain.block.R/C/L` says who blocks and who takes the tip. When the open plan's defence spots for that side differ from the defaults, the sheet shows a neutral sentence instead (they attack from their zone 4 / quick / zone 2, watch where everyone goes), in both languages. Step 3 replaces both with generated text.

**Resets** (my call; labels change to match, in both languages):

- "Reset spots after the whistle" resets the team spots and the open plan's defence, i.e. what the button's sheet shows. Other plans are untouched.
- Resetting one rotation's lanes resets them in the open plan.
- "Reset names, formations and settings" resets the team (names, rules, formations, team spots) and the open plan's defence and lanes. Other plans stay; deleting a plan is the Delete button's job.

**Reshaping done here.** The upgrade step (the `v` field is written but never read today), the team/plan split, and one helper for "the setup changed": save, redraw, glide (today each change picks its follow-up by hand). The other debt noted in the earlier code review (the setter written as `'S'` in many places, the match log, the engine's module-level state) stays out.

## Step 2: the player view

**The link.** Share gets a second button: "Link for the team" (read-only) next to the owner's own code. The read-only link is the same `vrb2` code with a flag.

**What a teammate sees on opening it.** The banner as today ("This link carries the team's plans: vs Team A, training…, shared 7 Dec"). Loading it puts the board in **player mode**, which stays on across visits until they leave it:

- Spots, formations, lanes, names, rules and plans can't be changed: no dragging pucks to new spots, no editing in the Team sheet. The Team sheet shows the plans to switch between, "Who are you?", and "Leave player mode" (with a confirm, since it opens editing on their copy; their copy is theirs, nothing goes back to the owner).
- **"Who are you?"** (decided) picks one of the 7 spots (setter, outside hitters 1 and 2, middles 1 and 2, opposite, libero), shown with the name when there is one ("Outside hitter 2 (Marta)"). A bench player picks the spot they play. It is stored as the spot's id on the device, so a newer link keeps it even if names moved. A full squad list is out of scope (see non-goals). Their puck stands out (a ring or outline, not colour alone, in light and dark) in every rotation and scenario, and the quiz starts on "where do _you_ stand".
- Switching plans, rotations and scenarios, playing the rally, the quiz, and keeping score all work as before (score and view are on the device only).
- A newer link from the owner replaces the plans and keeps who they are.

**Reshaping done here** (my call). The quiz flag (17 uses in `src/app`) mostly _freezes_ the board: no playing, scrubbing, keys or arrows. Player mode must not freeze it. So there are two derived checks:

- `frozen`: the quiz is on. Keeps today's 15 read sites.
- `canEdit`: neither the quiz nor player mode. Goes on the places that write the setup, which check no mode today: the drag commit in `court/drag.ts`, the reset and lane buttons in `sheets/Rally.tsx`, the edits in `sheets/Team.tsx`, and `setName`/`resetAll` in `actions.ts`. Guarding at the write is what makes "can't move a spot by accident" hold, not hiding buttons alone (they are hidden too).

**Version.** The `vrb2` code carries the date it was shared. In player mode the Team sheet shows "Plans from <date>". If an incoming link is older than what the teammate has, the banner says so and still lets them load it (my call).

## Step 3: block calls (short design later)

Direction, to be confirmed when we get there:

- A plan's defence becomes a list of block calls, each with a name ("0", "1", "5"), an optional note, and its own defence spots against their left, middle and right attack. Step 1's single defence becomes the first call.
- The rally sheet gets a block-call picker next to the attack side.
- Explanations are generated from where the six players are (who is at the net and blocking, who is inside the 3 m line on the tip, who takes line, cross-court, deep) instead of the fixed sentences in `src/app/i18n/*/rally.ts`, so they can't contradict the pucks. Who covers the tip may need to be marked explicitly rather than guessed; to be decided then.

## Step 4: setter calls (short design later)

Direction: a plan's attack lanes become a list of setter calls per rotation (receive and transition, as the lanes are now), each with a name and the sign described in words, plus who approaches where and who gets the ball. The rally sheet gets a setter-call picker. Tempo stays out (see non-goals).

## Left to the builder

- Where the open plan's name shows on the board, and the exact look of the "me" highlight (within the anti-goals and the existing contrast checks).
- The exact `vrb2` layout, as long as `vrb1` still loads and a test proves a round trip of several plans.
- Measure the link length with three plans; if it gets awkward for a chat message, say so before step 3 rather than compress early.
- How the issues are split (one per step is the expected shape; step 1 likely needs a PR).
