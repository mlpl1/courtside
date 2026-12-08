// Italian: the verdict on positions: badges, the sentence under the court, drag hints. Must match ../en/verdict.ts.
import type { Catalog } from '../types.ts';
import { plural } from '../fill.ts';

export const verdict: Catalog['verdict'] = {
  badge: {
    clear: 'Regolare',
    level: 'Al limite',
    fault: 'Fallo',
    free: 'Liberi',
    softok: 'In ordine',
    softoff: 'Fuori ordine'
  },
  clear: {
    all: p => plural('it', p.n, { one: "L'unica coppia è a posto.", other: 'Tutte le {n} coppie sono a posto.' }, p),
    server: p => plural('it', p.n, { one: "L'unica coppia è a posto. Chi batte è esente.", other: 'Tutte le {n} coppie sono a posto. Chi batte è esente.' }, p)
  },
  fault: {
    col: '{B} ({zb}) ha entrambi i piedi davanti a {A} ({za}). Deve stare in linea con {A} o più indietro.',
    row: '{A} ({za}) ha entrambi i piedi a destra di {B} ({zb}). Deve stare in linea con {B} o più a sinistra.'
  },
  level: {
    col: '{B} è in linea con {A}: regolare, ma senza margine.',
    row: '{A} e {B} sono affiancati senza margine: regolare, ma al limite.'
  },
  more: p => plural('it', p.n, { one: 'Un altro.', other: 'Altri {n}.' }, p),
  soft: {
    ok: 'Ordine di rotazione rispettato. Sulla vostra battuta è solo un promemoria.',
    off: "Fuori dall'ordine di rotazione: {A} e {B}. Non è fallo sulla vostra battuta."
  },
  free: 'Nessun fallo di posizione sulla vostra battuta. Solo chi batte ha un posto obbligato: dietro la linea di fondo.',
  hint: {
    drag: 'Verde è a posto, a righe è al limite ma regolare.',
    dragFree: 'Dentro il campo è regolare ovunque.',
    dragServer: 'Chi batte resta dietro la linea di fondo finché non colpisce la palla.',
    savedW: 'Salvato per {rot}, {phase}.',
    savedP: 'Salvato per tutte le rotazioni.',
    savedCall: 'Salvato in {call}, per tutti i piani.',
    player: 'Vista giocatore: i posti non si possono spostare.',
    locked: 'Qui {name} prosegue dal momento precedente. Sposta quel posto.'
  }
};
