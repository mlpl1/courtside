// Italian: the quiz. Must match ../en/quiz.ts.
import type { Catalog } from '../types.ts';
import { plural } from '../fill.ts';

export const quiz: Catalog['quiz'] = {
  intro: 'La lavagna nasconde tutti e chiede dove sta un giocatore. Controlla la risposta con le formazioni salvate.',
  about: 'Domande su',
  any: 'Qualsiasi giocatore',
  start: 'Inizia il quiz',
  stop: 'Esci dal quiz',
  q: '{rot}, {phase}: dove sta {name} al fischio?',
  how: 'Trascina la pedina dalla panchina al suo posto, poi controlla.',
  place: 'Prima posiziona la pedina.',
  keys: 'Con la tastiera: Tab fino al campo, sposta la pedina con le frecce (Maiusc per passi piccoli), poi premi Invio.',
  court: 'Campo. Posiziona {name} con le frecce, poi premi Invio.',
  pos: '{name}: {net} m dalla rete, {left} m dalla linea laterale sinistra.',
  check: 'Controlla',
  next: 'Prossima domanda',
  ok: 'Giusto, a {dist} m dal posto di squadra.',
  far: 'Regolare, ma il posto di squadra è a {dist} m. È il cerchio tratteggiato.',
  fault: 'Fallo di posizione.',
  score: p => plural('it', p.right, { one: '{right} giusta su {total}', other: '{right} giuste su {total}' }, p)
};
