// Italian: the score: rally buttons, sets, the rally log, the Score sheet. Must match ../en/score.ts.
import type { Catalog } from '../types.ts';

export const score: Catalog['score'] = {
  us: 'Noi',
  them: 'Loro',
  serve: { us: 'Battiamo noi', them: 'Battono loro' },
  set: { won: 'Set vinto', lost: 'Set perso', next: 'Inizia il prossimo set da Punti.' },
  rallies: 'Scambi',
  empty: 'Ancora nessuno scambio. Tocca la squadra che ha vinto lo scambio. La lavagna ruota solo quando riconquistate la battuta.',
  sets: 'Set {us}-{them}',
  new: 'Nuovo set',
  startIn: 'Rotazione di partenza',
  first: 'Prima battuta',
  to: 'Si gioca ai',
  start: 'Inizia il set',
  reset: 'Azzera la partita',
  log: {
    point: 'Punto in battuta. Nessuna rotazione, batte ancora {server}.',
    sideout: 'Cambio palla. Si ruota in {rot}, batte {server}.',
    lost: 'Battuta persa. Nessuna rotazione, si riceve in {rot}.',
    their: 'Punto loro. Si riceve ancora in {rot}.',
    setwon: 'Set vinto {us}-{them}.',
    setlost: 'Set perso {us}-{them}.',
    libOut: 'Esce il libero: {server} batte e resta in campo.',
    libIn: 'Entra il libero per {mb}.',
  },
  aria: {
    usWon: 'Abbiamo vinto lo scambio',
    themWon: 'Hanno vinto loro lo scambio',
    undo: "Annulla l'ultimo scambio",
    serveSwitch: 'Chi batte',
  },
};
