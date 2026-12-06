# Courtside: original design (approved 2026-12-01, "Build all of it")

> **Status.** The design the board was first built from, before the repository existed. The rules, the house rule,
> the feet model and the tactical defaults still describe the board (README links here for them). Intent, scope and
> non-goals are as of 2026-12-01; later work is tracked in GitHub issues.

## Intent

A single self-contained page (laptop + phone at courtside) that teaches and checks the rotations of
Michele's amateur indoor team (5-1). Correctness of the rules beats visual flourish.
Baseline to beat: "Rally Rotation Board" (v2). New artifact; v1 and v2 stay untouched.

## What the user said (answers to the four questions)

1. Serve rule: generally the new rule (serving team free). Sometimes they still start in their real
   rotational spots, loosely, and swap after, "just to remember the positions".
2. Receive: option 2 (four passers: two outsides, libero, opposite) and sometimes option 3 (W of five).
   The middle usually does not receive, but takes a short ball now and then.
3. Back row after the serve: libero goes back left (zone 5), back-row outside zone 6, setter/opposite zone 1.
4. Build all of it (incl. share code and quiz).

## Rules (FIPAV Regole di Gioco 2025-2028, in force 1 July 2025; same text as FIVB 2025-2028)

- 7.4: at the service hit only the RECEIVING team must be in rotational order. The serving team is free.
  Everyone except the server must be inside their own court.
- 7.4.3: positions are judged by the feet on the floor (last contact fixes the position).
  - 7.4.3.1 a back-row player must be level with, or have part of a foot farther from the centre line than,
    the most advanced foot of the corresponding front-row player (1 behind 2, 6 behind 3, 5 behind 4).
  - 7.4.3.2 a right (left) player must be level with, or have part of a foot closer to the right (left)
    sideline than, the farthest foot of the OTHER players of the same row (so 4-2 and 5-1 count too).
- 7.4.4: after the hit everyone is free. 7.5: fault judged at the instant of the hit.
- 12.5: serving team may not screen; hands may not be above the head until the ball crosses the net.
- 7.6: receiving team wins the rally -> point, serve, rotate one position clockwise.
- 19.3.2: libero replacements unlimited, ball out of play, a completed rally between two of them.

## House rule (must hold)

A middle who rotates to zone 1 serves, stays on court and defends zone 5 while we hold serve; the back-row
outside is in zone 6. The libero replaces him only after we lose the serve. Otherwise the libero is in for
whichever middle is in the back row.

## Feet model (board's reading of 7.4.3)

Each puck stands for two feet side by side, toes to the net: foot 0.30 m long, stance 0.46 m wide (outer edges).

- column pair (front F, back B), d = B.y - F.y: fault if d < -0.30; "level" if -0.30 <= d < 0.30; clear otherwise.
- row pair (left A, right B), d = B.x - A.x: fault if d < -0.46; "level" if -0.46 <= d < 0.46; clear otherwise.
  "Level" is legal by the letter and shown as amber (tight). Default formations must be clear everywhere.

## Serve modes (one setting)

- free (default): no check; pucks start in their defensive spots, server in the service zone.
- order: no fault, but pucks start in rotational order and the check runs as a neutral reminder.
- old: pre-2025 rule, serving formation checked, server exempt.

## Scope

Keep from v2: rally player (play/scrub/step), score -> rotation logic, log, undo, house rule,
legal-area shading while dragging, saved names and formations, keyboard shortcuts.
New: feet-based check; whistle formations editable per rotation and serve/receive; everything after the
whistle editable by role slot (all rotations); attack lane per hitter per rotation (receive / transition);
scenarios: rally start, they attack (their zone 4 / 3 / 2) with block, defence and transition, free ball;
one-screen phone layout; IT/EN; embedded font, no network; setup code (share/import, also via #hash);
quiz ("where do you stand in S4 on receive?").
Non-goals: setter-out plays, opponent formations, substitutions, statistics, cross-device sync.
Anti-goals: wrong rule text; a phone layout that needs page scrolling for court, verdict, transport or score.

## Tactical assumptions (to list in the final report; all editable on the board)

- Four passers = both outsides, libero, opposite; front-row middle stays short near the net.
- Setter target right of centre, about 1 m off the net (6.2, 0.9). Setter takes every second ball.
- First attack after receive: middle hits a quick in front of the setter; the front-row outside attacks from
  the side he passes on (right in S1 and S4), front-row opposite takes the other wing, back-row opposite
  attacks from zone 1 behind the 3 m line; back-row outside does not attack (covers).
- Transition and free ball: outside left, middle centre, opposite right (zone 1 back-row when setter is front).
- Base defence: front row at the net (outside left, middle centre, setter/opposite right);
  libero 5, outside 6 deep, setter/opposite 1.
- Block and defence (perimeter, 6 deep): double block on the wings (wing blocker + middle), off-blocker
  drops inside the 3 m line for the tip; line defender behind the block, cross-court defender digs.
  Their quick: middle + left blocker.
- Coverage: setter and middle close and short, three others in a cup behind the hitter.
- Italian UI calls rotations P1..P6 and uses P / S1 S2 / C1 C2 / O / L on the pucks.
