// The quiz. Keys start with `quiz.`; see ./index.ts.
import { plural } from '../fill.ts';

export const quiz = {
  intro: 'The board hides everyone and asks where one player stands. It checks the answer against your saved formations.',
  about: 'Ask about',
  any: 'Any player',
  start: 'Start the quiz',
  stop: 'Leave the quiz',
  q: '{rot}, {phase}: where does {name} stand at the whistle?',
  how: 'Drag the puck from the bench to its spot, then check.',
  place: 'Place the puck first.',
  keys: 'With a keyboard: Tab to the court, move the puck with the arrow keys (Shift for small steps), then press Enter.',
  court: 'Court. Place {name} with the arrow keys, then press Enter.',
  pos: '{name}: {net} m from the net, {left} m from the left sideline.',
  check: 'Check',
  next: 'Next question',
  ok: "Right, {dist} m from the team's spot.",
  far: "Legal, but the team's spot is {dist} m away. It is the dashed circle.",
  fault: 'Positional fault.',
  score: (p: { right: number; total: number }) => plural('en', p.right, { one: '{right} right out of {total}', other: '{right} right out of {total}' }, p)
};
