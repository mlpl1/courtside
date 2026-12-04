// The score: rally buttons, sets, the rally log, the Score sheet. Keys start with `score.`; see ./index.ts.

export const score = {
  us: 'Us',
  them: 'Them',
  serve: { us: 'We serve', them: 'They serve' },
  set: { won: 'Set won', lost: 'Set lost', next: 'Start the next set from Score.' },
  rallies: 'Rallies',
  empty: 'No rallies yet. Tap the side that won the rally. The board rotates only when you win the serve back.',
  sets: 'Sets {us}-{them}',
  new: 'New set',
  startIn: 'Starting rotation',
  first: 'First serve',
  to: 'Played to',
  start: 'Start the set',
  reset: 'Reset the match',
  log: {
    point: 'Point on our serve. No rotation, {server} serves again.',
    sideout: 'Side-out. Rotate to {rot}, {server} serves.',
    lost: 'Serve lost. No rotation, we receive in {rot}.',
    their: 'Point to them. We receive again in {rot}.',
    setwon: 'Set won {us}-{them}.',
    setlost: 'Set lost {us}-{them}.',
    libOut: 'The libero comes off: {server} serves and stays on.',
    libIn: 'Libero in for {mb}.',
  },
  aria: {
    usWon: 'We won the rally',
    themWon: 'They won the rally',
    undo: 'Undo the last rally',
    serveSwitch: 'Who serves',
  },
};
