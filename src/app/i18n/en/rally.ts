// The rally: scenarios, their attack side, the moments and their explanation, attack lanes, the Rally sheet. Keys start with `rally.`; see ./index.ts.
import { plural } from '../fill.ts';

type Who = { who: string; n: number }; // the players named in one group of the defence, and how many

export const rally = {
  scenario: { start: 'Rally start', attack: 'They attack', free: 'Free ball' },
  side: { R: 'Their zone 4', C: 'Their quick', L: 'Their zone 2' },
  stage: {
    whistle: 'Whistle',
    pass: 'Pass',
    set: 'Set',
    attack: 'Attack and cover',
    over: 'Base defence',
    base: 'Base defence',
    block: 'Block and defence',
    dig: 'Dig',
    free: 'Free ball',
    freepass: 'Free-ball pass'
  },
  explain: {
    recv: {
      whistle: '{passers} wait for the serve. {S} runs to the target as soon as it is hit.',
      whistle0: 'Nobody waits behind the front zone. {S} runs to the target as soon as the serve is hit.',
      pass: '{passer} passes high to the target, right of centre and about a metre off the net.'
    },
    set: '{S} sets {hitter} {at}. The hitters are at the start of their run-up.',
    attack: '{hitter} attacks {at}. Everyone else closes in to cover a blocked ball.',
    over: {
      base: 'The ball is on their side. Base defence: {FL}, {FM} and {FR} at the net from left to right; {BL} in zone 5, {BM} in zone 6, {BR} in zone 1.',
      mb: '{MB} served, so he stays on court and defends zone 5; {BM} takes zone 6. The libero comes in for him once the serve is lost.'
    },
    serve: {
      free: 'When you serve, your team may stand anywhere inside the court (rule 7.4). You start on the defence spots. Keep hands down until the ball crosses the net.',
      order: 'No positional fault on your own serve, but you start in rotation order to remember it, then switch.',
      old: 'Pre-2025 rule: everyone except the server holds rotation order until the ball is hit.'
    },
    base: 'Base defence while they build their attack.',
    // block and defence: written from where the pucks stand (VB.readDefence), so it never contradicts them
    def: {
      open: {
        R: 'They attack from their zone 4, on your right.',
        L: 'They attack from their zone 2, on your left.',
        C: 'Their middle hits a quick.'
      },
      call: '{call}:',
      notPlan: "Not the plan's call: {plan} uses {call} here.", // first, when the call on screen isn't the open plan's
      block: (p: Who) => plural('en', p.n, { one: '{who} blocks.', other: '{who} block.' }, p),
      blockNone: 'Nobody blocks.',
      tip: (p: Who) => plural('en', p.n, { one: '{who} takes the tip.', other: '{who} take the tip.' }, p),
      line: (p: Who) => plural('en', p.n, { one: '{who} takes the line.', other: '{who} take the line.' }, p),
      cross: (p: Who) => plural('en', p.n, { one: '{who} takes the cross-court ball.', other: '{who} take the cross-court ball.' }, p),
      left: (p: Who) => plural('en', p.n, { one: '{who} defends the left side.', other: '{who} defend the left side.' }, p),
      right: (p: Who) => plural('en', p.n, { one: '{who} defends the right side.', other: '{who} defend the right side.' }, p),
      deep: '{who} stays deep.' // only one player is ever "deep"
    },
    dig: '{digger} digs the ball high towards the middle of the court. {S} is already on the way to the target.',
    free: {
      ball: 'Free ball: they cannot attack. The front row comes off the net to the 3 m line and {S} goes to the target.',
      pass: '{passer} plays an easy pass to the target.'
    }
  },
  laneAt: {
    L: 'on the left',
    C: 'in the middle, a quick',
    R: 'on the right',
    BR: 'from the back row on the right',
    BC: 'from the back row in the middle',
    '-': 'nowhere'
  },
  callDefault: 'Standard defence', // the first block call while it has no name of its own
  serveTo: 'Serve goes to',
  setTo: 'Set goes to',
  from: 'They attack from',
  call: 'Block call',
  callPlan: 'plan', // after the name of the plan's call for this side
  // one whole text per side: the side labels above are capitalised chip labels
  useCall: { R: 'Use against their zone 4 in {plan}', C: 'Use against their quick in {plan}', L: 'Use against their zone 2 in {plan}' },
  lanes: 'Attack lanes in {rot}',
  ctx: { r: 'First attack after receive', t: 'Transition and free ball' },
  lines: 'Lines between checked pairs',
  resetW: 'Reset this formation',
  resetP: 'Reset spots after the whistle',
  resetL: 'Reset these lanes',
  lane: { L: 'Left', C: 'Middle', R: 'Right', BC: 'Pipe', BR: 'Zone 1', '-': 'None' },
  aria: {
    cycle: 'Tap again to move their attack along the net',
    scenario: 'What happens in the rally',
    play: 'Play the rally',
    pause: 'Pause',
    prev: 'Previous moment',
    next: 'Next moment',
    scrub: 'Move through the rally'
  }
};
