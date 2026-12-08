# Quiz on block calls

Status: approved 2026-12-08. Follows block calls (`2026-12-08-block-calls-design.md`, merged as #54), which left this as "the next piece of work, right after".

## Why

Block calls tell the players behind where the block will be, so each knows which part of the court is theirs. Teammates have to learn two things: **where they stand on each call**, and **which call the team uses against each opponent**. The quiz today only asks where players stand at the whistle.

## Goals

- Quiz questions about their attack, answered by placing your puck where you stand when they hit (the block stage of the Rally sheet).
- Two kinds of question, mixed (decided with the owner):
  - **Call question:** "P3, after your serve: they attack from their zone 4 and the MB calls 1. Where does Anna stand?" This tests what the call means.
  - **Plan question:** "P3, after your serve: vs Team A, they attack from their zone 4. Where does Anna stand?" The player also has to know which call the plan uses.
- When the answer is wrong, the board shows the right spot (the dashed circle, as today). A plan question's answer also names the call: "vs Team A uses 1 against their zone 4."

## Non-goals

- Asking which call the plan uses without placing a puck (a multiple choice). The spot is what matters on court, and the answer text teaches the call.
- Questions about the dig, our set or our attack.
- Saving quiz scores, or keeping separate scores for each kind of question.

## Anti-goals (a failure even if it works)

- The quiz's right spot differs from what the Rally sheet shows for that call, rotation and phase.
- A plan question about a side where nobody chose a call for that plan: it would teach a fallback as if it were the plan.
- A plan question that names the call, which gives the answer away.

## Approaches considered

What a question names (decided: **3**):

1. **The call only.** Never tests the opponent part.
2. **The opponent only.** Doesn't work until plans have chosen calls, and a wrong answer mixes up two mistakes: the wrong call and the wrong spot.
3. **A mix (chosen).** Call questions always work. Plan questions join once a plan has chosen a call for an attack.

How the right spot is found (my call): **from the same script the Rally sheet draws** (`VB.buildScript` with their attack, the side and the call). This keeps anti-goal 1 true by construction. Reading the call's `def` directly would duplicate the slot logic.

## Design

### What is asked

- A question is `{ kind: 'whistle' | 'call' | 'plan', step, weServe, id, side?, call?, plan? }`. Whistle questions are today's, unchanged.
- **Rotation and phase** are drawn as today, and the question shows them. They decide who is in which slot, and whether the libero is on.
- **The call** for a call question is any team call, chosen at random.
- **A plan question** picks a plan and a side **where that plan has an explicit choice** (`use[side]` set). Its call is that choice. When no plan has one, only call questions are asked (anti-goal 2). The text names the plan (`planName`), never the call (anti-goal 3).
- The mix is half and half when plan questions are possible (my call).
- "Ask about" (which player) works as today.
- A new choice in the Quiz sheet, **"Questions": At the whistle / Block calls / Both**, defaults to **Both** (my call). It is device only, like "Ask about".

### What the court shows

- Their attack frozen at the **block** stage. Everyone is hidden except the ball at their hitter, so the side is visible as well as written. The asked puck waits on the bench, as today.
- Placing works as today (drag, or arrow keys and Enter), clamped to the court the way a defence spot is (`VB.clampAnchor`).

### The check

- Right = within `VB.QUIZ_RADIUS` (1 m) of the asked player's spot in the block stage. The overlap rule doesn't apply after the serve, so a calls answer is always legal.
- The result text reuses "Right, {dist} m…" / "the team's spot is {dist} m away…". A plan question adds "vs Team A uses 1 against their zone 4." both when the answer is right and when it is wrong.
- The score counts both kinds together, as today.

### Player view

The quiz is already open to teammates. Calls questions work the same there.

### Texts

New texts are added in English and Italian (`add-text` skill): the question for each kind, the "Questions" choice and its three options, and the plan's line in the answer. The wording is the builder's.

## Left to the builder

- The exact shape of the question object in `core.d.ts`, and how `quizQuestion` and `quizCheck` split by kind.
- How the engine freezes the timeline on the block stage instead of the whistle.
- The wording, within the examples above.
- Browser checks (`add-browser-check` skill): at least one call question placed right, one wrong showing the circle, and one plan question naming the plan and not the call.
