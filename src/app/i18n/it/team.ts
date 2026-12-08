// Italian: the Team sheet: names, settings, sharing and loading a setup. Must match ../en/team.ts.
import type { Catalog } from '../types.ts';

export const team: Catalog['team'] = {
  players: 'Giocatori',
  nameFor: 'Nome per {role}',
  me: { title: 'Chi sei?', none: 'Nessuno in particolare', note: 'La tua pedina ha un anello e il quiz chiede prima di te.' },
  libero: 'Si gioca con il libero',
  liberoZone: 'Il libero difende in',
  z5: 'Posto 5',
  z6: 'Posto 6',
  serve: {
    title: 'Quando battiamo',
    free: 'Liberi: si parte dai posti di difesa',
    order: 'Liberi: si parte in ordine di rotazione, poi si cambia',
    old: "Regola pre-2025: l'ordine di rotazione è controllato"
  },
  plans: {
    title: 'Piani di gioco',
    pick: 'Piano aperto',
    name: 'Nome del piano',
    unnamed: 'Il mio piano',
    add: 'Nuovo piano (una copia)',
    remove: 'Elimina questo piano',
    changed: 'Modificato: {date}'
  },
  calls: {
    title: 'Chiamate a muro',
    base: 'Chiamata',
    name: 'Nome',
    note: 'Nota',
    notePlaceholder: 'Perché chi è dietro si mette lì',
    add: 'Nuova chiamata',
    remove: 'Elimina chiamata',
    full: "Al massimo 8 chiamate: eliminane una per aggiungerne un'altra."
  },
  share: "Condividi l'impostazione",
  shareText: 'Questo codice contiene nomi, impostazioni, formazioni, posti e tutti i piani di gioco. Incollalo nella chat di squadra.',
  copy: 'Copia il codice',
  copied: 'Copiato',
  copyFail: 'Seleziona il codice e copialo a mano.',
  link: 'Mettilo nel link',
  linked: "L'indirizzo della pagina ora contiene l'impostazione. Copia il link dal browser o da Condividi.",
  player: {
    teamLink: 'Link per la squadra',
    teamLinkText: 'Un link di sola lettura: la squadra vede i piani e i propri posti ma non può modificarli.',
    copied: 'Link copiato. Incollalo nella chat di squadra.',
    copyFail: "L'indirizzo della pagina ora contiene il link per la squadra. Copialo dal browser.",
    mode: 'Vista giocatore: i piani sono in sola lettura.',
    from: 'Piani condivisi: {date}',
    leave: 'Esci dalla vista giocatore',
    leaveNote: 'Poi potrai modificare la tua copia. Nulla torna alla squadra.'
  },
  load: "Carica un'impostazione",
  paste: 'Incolla un codice o un link',
  loadBtn: 'Leggi il codice',
  preview: '{names} nomi, {formations} formazioni, {spots} posti, {plans} piani di gioco. Caricandolo sostituisci la tua impostazione.',
  replace: 'Sostituisci la mia impostazione',
  loaded: 'Impostazione caricata.',
  resetAll: 'Ripristina nomi, formazioni, impostazioni e questo piano',
  error: {
    format: 'Questo non è un codice di impostazione.',
    version: 'Questo codice viene da una lavagna più recente. Apri quella lavagna per usarlo.',
    damaged: "Il codice è incompleto o danneggiato. Copialo di nuovo dall'inizio."
  },
  fromLink: {
    found: "Questo link contiene un'impostazione di squadra.",
    plans: 'Questo link contiene i piani della squadra: {plans}. Condivisi: {date}.',
    older: 'È più vecchio dei piani che hai (condivisi: {date}).',
    load: 'Caricala',
    ignore: 'Ignora'
  },
  storeOff: 'Questo browser non conserva i dati di questa pagina. Usa il codice di impostazione per salvare il lavoro.'
};
