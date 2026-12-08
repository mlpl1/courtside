# Block calls

Status: approved 2026-12-08. Step 3 of `2026-12-07-game-plans-design.md` (steps 1 and 2 are merged: several plans, the player view).

## Why

Before each of their attacks the middle blocker calls the block ("0", "1", "5", a side call for diagonal or straight). The call is for the players **behind**: it tells them where the block will be, so they know which part of the court is theirs. On "0" the MB goes straight at the ball, so the ball is covered there and the back row places itself around it; every other call moves the back row in its own way.

The owner wants teammates to learn, for each call, where they stand against each of the opponent's attacks, and for each opponent which call the team will use.

The calls are the **team's** vocabulary (the owner thinks most teams use this form of calls): "0" means the same thing against every opponent. What the numbers mean is the team's convention and the owner isn't sure of every detail, so the board never hard-codes a meaning: a call is a name plus where all six players stand.

## Goals

- A team-wide list of **block calls**, each with a name, an optional note (the why), and where all six players stand against their left, middle and right attack.
- Each **plan** says which call the team uses against each of the three attacks ("vs Team A: 1 against their zone 4, 0 on the quick").
- In the rally, the court opens on the plan's call; anyone (players in player view included) can flip through the other calls.
- The sentence under the court is **written from where the pucks are** (who blocks, who takes the tip, line, cross-court, deep), plus the call's note. It can never contradict the picture.

## Non-goals

- Ready-made calls with a meaning ("0", "1", "5" pre-placed). The owner isn't sure of every meaning, and a wrong default teaches the wrong spot.
- One opponent's own version of a call (approach 2 below).
- Quiz questions about calls. Decided: the next piece of work, right after this step (see Quiz).
- Defence per rotation. Defence stays by court slot (front left … back right), as today.
- Drawing the block's shadow or the attack's angles on the court.
- Setter calls (step 4).

## Anti-goals (a failure even if it works)

- The sentence says one thing while the pucks show another.
- A teammate looks at a call that isn't the plan's without the board saying so, and learns it as the plan.
- Defence spots the owner already placed (in any plan) are lost or changed by the upgrade.
- Two teammates holding the same link see different meanings for the same call.

## Constraints

- Everything from the game-plans design still holds: single page, no server, `localStorage`, offline; English and Italian for every text (`add-text` skill); browser checks listed (`add-browser-check` skill).
- Every code that loads today keeps loading: `vrb1`, `vrb2` (with or without the view-only flag), and stores saved by step 1 and step 2.
- Player view (step 2): calls, their spots and the plan's choices can't be changed there; switching which call is shown can.

## Approaches considered

Where the calls live (decided: **1**):

1. **Team calls; the plan picks which call to use against each attack (chosen).** Calls are defined once for the team; a plan only chooses. Per-opponent strategy is choosing calls; a call means the same everywhere, which is what a teammate needs to learn it.
2. **Team calls, and a plan can adjust a call's spots for one opponent.** More flexible, but "0" would look different this week and a teammate would have to know that. Against learning one meaning per call.
3. **Team calls only; plans hold nothing about defence.** Simplest, but the plan no longer says which call to expect against whom, which was the per-opponent part.

Calls in each plan (step 1's direction) was dropped: the owner said the calls are team calls.

## Design

### What is stored

- **Team** (next to formations and team spots): `calls: [{ id, name, note, def }]`, at least one, at most 8 (my call). `def` has the same keys as today's plan defence (`defR.FL` … `defL.BR`); a key missing means the default spot from `src/core/play.js`. Name up to 24 characters like plan names; note up to 140 (my call).
- **Plan**: `use: { R, C, L }`, a call id per attack side; a missing or unknown id means the first call. The plan's own defence spots (`def`) go away (see Upgrade).
- **Device only** (like the score and the open rotation): which call is on screen. It is not in codes.

### The first call

A fresh board has one call holding today's default defence. Its name is empty and shows as "Standard defence" / "Difesa standard" in the board's language, the way an unnamed plan shows as "My plan" (my call; not "Base defence", which is already the title of the stage before the block and shows other spots). The owner renames it and adds the rest.

### Upgrade (store and codes)

- A store saved by step 1/2, and a `vrb2`/`vrb1` code: the team gets the first call (no own spots). Then **each plan that has its own defence spots becomes a team call**, named after the plan (an unnamed plan gives "My plan"/"Il mio piano", numbered if needed, as plan copies are), holding those spots, and that plan uses it against all three attacks. Plans with no own spots use the first call. Plans whose spots are identical share one call (named after the first of them). This keeps every picture exactly as it was. If that gives more than 8 calls, the upgrade keeps them all (nothing is lost) and "New call" stays off until the owner deletes some (my call: the "nothing lost" anti-goal beats the cap). The owner can rename or delete those calls afterwards.
- The new store version and the new code prefix (`vrb3`) are the builder's to lay out. `sameSetup` compares the calls and the plans' choices as well.

### The Rally sheet (their attack)

When their attack is on screen, under "Attack from":

```
Attack from   [ Zone 4 ] [ Quick ] [ Zone 2 ]
Block call    [ Base ] [ 0 ] [ 1 • plan ] [ 5 ] [ Diagonal ]
              “1”: the block takes the line, BR covers the cross.   ← the call's note
              [ Use against zone 4 in vs Team A ]                    ← editor only, hidden when it already is
```

- The chips list the team's calls; the plan's call for this side carries a mark ("plan" / "piano") that isn't only colour.
- Opening their attack, or changing the side, or switching plan, shows the plan's call for that side. Picking another chip shows that call; the court glides to it.
- When the call on screen isn't the plan's, the sentence under the court starts by saying so ("Not the plan's call: against zone 4, vs Team A uses 1.") (anti-goal 2).
- **Editing a call's spots**: in editor mode, dragging a puck during the block stage moves that player's spot in the call on screen, for every plan (it's a team call). The hint after the first such drag says so once (my call).

### Managing calls (Team sheet)

A "Block calls" section next to the plans, editor only: each call's name and note, "New call" (starts as a copy of the call on screen, named with the next free number of the pattern "Call 2", my call), and Delete (two taps; not on the last call; plans that used it fall back to the first call). Player view shows the list read-only (names and notes) or not at all: builder's call.

### The sentence under the court

Written from the six positions in the block stage of the call on screen (court coordinates: x across the court, y from the net), in both languages:

- **Who blocks**: players at the net (front row, close to the net).
- **The tip**: a player who isn't blocking and is in front of or near the 3 m line.
- **Line, cross-court, deep**: the others, by which side of the court they're on relative to the attack (the attack's side of the court is the line) and how deep they are.

Then the call's note, if any. The thresholds and the wording are the builder's, with two tests that pin it: the default defence reads with the same meaning as today's fixed sentences (`rally.explain.block.R/C/L`), and moving a puck changes the sentence to match. When the positions don't fit a clear reading (two players on the tip, nobody at the net), the sentence says what it sees rather than guessing ("Nobody blocks."). The neutral "this plan has its own defence" sentence from step 1 goes away.

### Player view

Teammates switch calls with the chips and see the plan's mark and the note. No dragging, no "Use against…", no call management (the step 2 guard covers the writes).

### Quiz

Unchanged in this step: the quiz only asks where players stand at the whistle. Decided with the owner: questions about calls ("They attack from zone 4, the MB calls 1: where do you stand?", checked against that call's spot) are their own piece of work right after this step, once the calls can be tried on the court.

### Resets

- "Reset spots after the whistle" resets the team spots and, when their attack is on screen, the call on screen's spots (what the sheet shows); other calls are untouched. With their attack not on screen it leaves the calls alone (my call).
- "Reset names, formations and settings" resets the team, which now includes the calls (back to the one Base call), and the open plan's choices and lanes.

### Codes and the banner

Calls travel in the team part of the code, plans carry their `use`. Measured with today's encoder: about 2,600 characters with 4 calls and short notes, about 4,300 with 8 calls and short notes, about 5,400 with 8 calls and full notes (all six named, three plans with lanes). Chat apps carry links of that length, so the layout stays plain (my call); the builder may store spots more compactly (e.g. fewer decimals) if it's cheap and round-trips exactly. Edits to calls count as changes for the banner's "this link is older" check (a team date next to the plans' dates, my call).

## Left to the builder

- Store version and code layout, ids, the upgrade code.
- The sentence's thresholds and wording, within the tests above.
- Where exactly the chips, the note and "Use against…" sit, and how player view shows the call list.
- How the plan mark looks, as long as it isn't colour alone.
