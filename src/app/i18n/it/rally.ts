// Italian: the rally: scenarios, their attack side, the moments and their explanation, attack lanes, the Rally sheet. Must match ../en/rally.ts.
import type { Catalog } from '../types.ts';
import { plural } from '../fill.ts';

export const rally: Catalog['rally'] = {
  scenario: { start: 'Inizio azione', attack: 'Attaccano loro', free: 'Free ball' },
  side: { R: 'Loro posto 4', C: 'Primo tempo', L: 'Loro posto 2' },
  stage: {
    whistle: 'Al fischio',
    pass: 'Ricezione',
    set: 'Alzata',
    attack: 'Attacco e copertura',
    over: 'Difesa base',
    base: 'Difesa base',
    block: 'Muro e difesa',
    dig: 'Difesa',
    free: 'Free ball',
    freepass: 'Appoggio'
  },
  explain: {
    recv: {
      whistle: '{passers} aspettano la battuta. {S} parte verso la zona di alzata appena la palla viene colpita.',
      whistle0: "Nessuno aspetta dietro la zona d'attacco. {S} parte verso la zona di alzata appena la battuta viene colpita.",
      pass: '{passer} riceve alto in zona di alzata, a destra del centro e a circa un metro da rete.'
    },
    set: "{S} alza per {hitter} {at}. Gli attaccanti sono all'inizio della rincorsa.",
    attack: '{hitter} attacca {at}. Tutti gli altri si avvicinano per la copertura.',
    over: {
      base: 'Palla nel loro campo. Difesa base: a rete, da sinistra, {FL}, {FM} e {FR}; dietro {BL} in posto 5, {BM} in posto 6, {BR} in posto 1.',
      mb: '{MB} ha battuto, quindi resta in campo e difende in posto 5; {BM} va in posto 6. Il libero entra al suo posto appena si perde la battuta.'
    },
    serve: {
      free: 'Quando battete, la squadra può disporsi liberamente dentro il campo (regola 7.4). Si parte già dai posti di difesa. Mani basse finché la palla non supera la rete.',
      order: 'Nessun fallo di posizione sulla vostra battuta, ma si parte in ordine di rotazione per ricordarlo, poi si cambia.',
      old: 'Regola pre-2025: tutti tranne chi batte restano in ordine di rotazione finché la palla non viene colpita.'
    },
    base: "Difesa base mentre loro costruiscono l'attacco.",
    def: {
      open: {
        R: 'Attaccano dal loro posto 4, alla vostra destra.',
        L: 'Attaccano dal loro posto 2, alla vostra sinistra.',
        C: 'Il loro centrale attacca un primo tempo.'
      },
      call: '{call}:',
      notPlan: 'Non è la chiamata del piano: {plan} qui usa {call}.',
      block: p => plural('it', p.n, { one: '{who} a muro.', other: '{who} a muro.' }, p),
      blockNone: 'Nessuno a muro.',
      tip: p => plural('it', p.n, { one: '{who} sul pallonetto, dentro i 3 metri.', other: '{who} sul pallonetto, dentro i 3 metri.' }, p),
      line: p => plural('it', p.n, { one: '{who} sul lungolinea.', other: '{who} sul lungolinea.' }, p),
      cross: p => plural('it', p.n, { one: '{who} sulla diagonale.', other: '{who} sulla diagonale.' }, p),
      left: p => plural('it', p.n, { one: '{who} difende il lato sinistro.', other: '{who} difendono il lato sinistro.' }, p),
      right: p => plural('it', p.n, { one: '{who} difende il lato destro.', other: '{who} difendono il lato destro.' }, p),
      deep: '{who} resta profondo.'
    },
    dig: '{digger} difende alta verso il centro del campo. {S} sta già andando in zona di alzata.',
    free: {
      ball: 'Free ball: non possono attaccare. La prima linea si stacca da rete fino ai 3 metri e {S} va in zona di alzata.',
      pass: '{passer} appoggia in zona di alzata.'
    }
  },
  laneAt: {
    L: 'da posto 4',
    C: 'al centro, primo tempo',
    R: 'da posto 2',
    BR: 'da seconda linea, posto 1',
    BC: 'da seconda linea, al centro',
    '-': 'da nessuna parte'
  },
  callDefault: 'Difesa standard',
  serveTo: 'La battuta va su',
  setTo: 'Alzata per',
  from: 'Da dove attaccano',
  call: 'Chiamata a muro',
  callPlan: 'piano',
  useCall: { R: 'Usa contro il loro posto 4 in {plan}', C: 'Usa contro il loro primo tempo in {plan}', L: 'Usa contro il loro posto 2 in {plan}' },
  lanes: "Corsie d'attacco in {rot}",
  ctx: { r: 'Primo attacco dopo la ricezione', t: 'Contrattacco e free ball' },
  lines: 'Linee tra le coppie controllate',
  resetW: 'Ripristina questa formazione',
  resetP: 'Ripristina i posti dopo il fischio',
  resetL: 'Ripristina queste corsie',
  lane: { L: 'Posto 4', C: 'Posto 3', R: 'Posto 2', BC: 'Pipe', BR: 'Posto 1', '-': 'Nessuna' },
  aria: {
    cycle: 'Tocca di nuovo per spostare il loro attacco lungo la rete',
    scenario: "Cosa succede nell'azione",
    play: "Avvia l'azione",
    pause: 'Pausa',
    prev: 'Momento precedente',
    next: 'Momento successivo',
    scrub: "Scorri l'azione"
  }
};
