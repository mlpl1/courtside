// Italian: the quiz. Must match ../en/quiz.ts.
import type { Catalog } from '../types.ts';
import { plural } from '../fill.ts';

export const quiz: Catalog['quiz'] = {
  intro: 'La lavagna nasconde tutti e chiede dove sta un giocatore. Controlla la risposta con le formazioni salvate e le chiamate a muro.',
  kinds: 'Domande',
  kind: { whistle: 'Al fischio', calls: 'Chiamate a muro', both: 'Entrambe' },
  about: 'Domande su',
  any: 'Qualsiasi giocatore',
  start: 'Inizia il quiz',
  stop: 'Esci dal quiz',
  q: '{rot}, {phase}: dove sta {name} al fischio?',
  qCall: {
    R: '{rot}, {phase}: attaccano dal loro posto 4 e il centrale chiama {call}. Dove sta {name}?',
    C: '{rot}, {phase}: attaccano di primo tempo e il centrale chiama {call}. Dove sta {name}?',
    L: '{rot}, {phase}: attaccano dal loro posto 2 e il centrale chiama {call}. Dove sta {name}?'
  },
  qPlan: {
    R: '{rot}, {phase}, piano {plan}: attaccano dal loro posto 4. Dove sta {name}?',
    C: '{rot}, {phase}, piano {plan}: attaccano di primo tempo. Dove sta {name}?',
    L: '{rot}, {phase}, piano {plan}: attaccano dal loro posto 2. Dove sta {name}?'
  },
  planCall: {
    R: '{plan} usa {call} contro il loro posto 4.',
    C: '{plan} usa {call} contro il loro primo tempo.',
    L: '{plan} usa {call} contro il loro posto 2.'
  },
  how: 'Trascina la pedina dalla panchina al suo posto, poi controlla.',
  place: 'Prima posiziona la pedina.',
  keys: 'Con la tastiera: Tab fino al campo, sposta la pedina con le frecce (Maiusc per passi piccoli), poi premi Invio.',
  court: 'Campo. Posiziona {name} con le frecce, poi premi Invio.',
  pos: '{name}: {net} m dalla rete, {left} m dalla linea laterale sinistra.',
  check: 'Controlla',
  next: 'Prossima domanda',
  ok: 'Giusto, a {dist} m dal posto di squadra.',
  far: 'Regolare, ma il posto di squadra è a {dist} m. È il cerchio tratteggiato.',
  farCall: 'Non proprio: il posto di squadra è a {dist} m. È il cerchio tratteggiato.',
  fault: 'Fallo di posizione.',
  score: p => plural('it', p.right, { one: '{right} giusta su {total}', other: '{right} giuste su {total}' }, p)
};
