// The quiz. Keys start with `quiz.`; see ./index.ts.
import { plural } from '../fill.ts';

export const quiz = {
  intro: 'The board hides everyone and asks where one player stands. It checks the answer against your saved formations and block calls.',
  kinds: 'Questions',
  kind: { whistle: 'At the whistle', calls: 'Block calls', both: 'Both' },
  about: 'Ask about',
  any: 'Any player',
  start: 'Start the quiz',
  stop: 'Leave the quiz',
  q: '{rot}, {phase}: where does {name} stand at the whistle?',
  // one whole text per side, as rally.useCall
  qCall: {
    R: '{rot}, {phase}: they attack from their zone 4 and the MB calls {call}. Where does {name} stand?',
    C: '{rot}, {phase}: they attack on the quick and the MB calls {call}. Where does {name} stand?',
    L: '{rot}, {phase}: they attack from their zone 2 and the MB calls {call}. Where does {name} stand?'
  },
  qPlan: {
    R: '{rot}, {phase}, plan {plan}: they attack from their zone 4. Where does {name} stand?',
    C: '{rot}, {phase}, plan {plan}: they attack on the quick. Where does {name} stand?',
    L: '{rot}, {phase}, plan {plan}: they attack from their zone 2. Where does {name} stand?'
  },
  planCall: { R: '{plan} uses {call} against their zone 4.', C: '{plan} uses {call} against their quick.', L: '{plan} uses {call} against their zone 2.' },
  how: 'Drag the puck from the bench to its spot, then check.',
  place: 'Place the puck first.',
  keys: 'With a keyboard: Tab to the court, move the puck with the arrow keys (Shift for small steps), then press Enter.',
  court: 'Court. Place {name} with the arrow keys, then press Enter.',
  pos: '{name}: {net} m from the net, {left} m from the left sideline.',
  check: 'Check',
  next: 'Next question',
  ok: "Right, {dist} m from the team's spot.",
  far: "Legal, but the team's spot is {dist} m away. It is the dashed circle.",
  farCall: "Not quite: the team's spot is {dist} m away. It is the dashed circle.",
  fault: 'Positional fault.',
  score: (p: { right: number; total: number }) => plural('en', p.right, { one: '{right} right out of {total}', other: '{right} right out of {total}' }, p)
};
