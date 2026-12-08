// The verdict on positions: badges, the sentence under the court, drag hints. Keys start with `verdict.`; see ./index.ts.
import { plural } from '../fill.ts';

export const verdict = {
  badge: { clear: 'Legal', level: 'Tight', fault: 'Fault', free: 'Free', softok: 'In order', softoff: 'Out of order' },
  clear: {
    all: (p: { n: number }) => plural('en', p.n, { one: 'The only pair is clear.', other: 'All {n} pairs are clear.' }, p),
    server: (p: { n: number }) =>
      plural('en', p.n, { one: 'The only pair is clear. The server is exempt.', other: 'All {n} pairs are clear. The server is exempt.' }, p)
  },
  fault: {
    col: '{B} ({zb}) has both feet in front of {A} ({za}). {B} must be level with {A} or behind.',
    row: '{A} ({za}) has both feet to the right of {B} ({zb}). {A} must be level with {B} or to the left.'
  },
  level: {
    col: '{B} is level with {A}: legal, with no margin.',
    row: '{A} and {B} are side by side with no margin: legal, but tight.'
  },
  more: (p: { n: number }) => plural('en', p.n, { one: '{n} more.', other: '{n} more.' }, p),
  soft: {
    ok: 'Rotation order kept. On your own serve it is only a reminder.',
    off: 'Out of rotation order: {A} and {B}. Not a fault on your own serve.'
  },
  free: 'No positional fault on your own serve. Only the server has a set place: behind the end line.',
  hint: {
    drag: 'Green is clear, stripes are level and still legal.',
    dragFree: 'Anywhere inside the court is legal.',
    dragServer: 'The server stays behind the end line until the ball is hit.',
    savedW: 'Saved for {rot}, {phase}.',
    savedP: 'Saved for every rotation.',
    savedCall: 'Saved in {call}, for every plan.',
    player: 'Player view: spots can’t be moved.',
    locked: '{name} carries on from the moment before. Move that spot instead.'
  }
};
