// Italian: the Rules sheet. Must match ../en/rules.ts.
import type { Catalog } from '../types.ts';

export const rules: Catalog['rules'] = {
  h1: 'Come si giudicano le posizioni',
  p1: "Le posizioni si controllano nell'istante in cui il battitore colpisce la palla, e solo per la squadra in ricezione (Regole di Gioco FIPAV 2025-28, regola 7.4). Dopo il colpo tutti sono liberi di muoversi.",
  p2: 'Gli arbitri guardano i piedi (7.4.3). Un giocatore di seconda linea è in fallo solo se ha entrambi i piedi davanti al giocatore di prima linea corrispondente. Un giocatore laterale è in fallo solo se ha entrambi i piedi oltre un compagno della stessa linea. In linea è regolare.',
  diagram: "Tre posizioni viste dall'alto: regolare, al limite e fallo.",
  p3: 'Su questa lavagna ogni pedina rappresenta due piedi affiancati, lunghi 30 cm e larghi 46 cm in tutto. Una postura reale guadagna o perde qualche centimetro, quindi lasciate margine.',
  h2: 'Rotazione e libero',
  p4: 'Si ruota di una posizione in senso orario solo quando si vince lo scambio sulla loro battuta (7.6).',
  p5: 'Regola di squadra su questa lavagna: il centrale che arriva in posto 1 batte, resta in campo e difende in posto 5 finché tenete la battuta. Il libero lo sostituisce solo dopo la battuta persa. Altrimenti il libero è in campo per il centrale di seconda linea.',
  h3: 'Come leggere il campo',
  l1: 'Bordo pieno: prima linea. Bordo tratteggiato: seconda linea.',
  l2: 'Numero piccolo: il posto del giocatore nella rotazione.',
  l3: 'Anello sottile: aspetta la battuta. Anello spesso: gioca la palla subito dopo.',
  l4: 'Area verde: a posto. Area a righe: al limite, ancora regolare. Fuori da entrambe: fallo.',
  h4: 'Cosa assumono le formazioni di partenza',
  a1: "Quattro ricevitori: i due schiacciatori, l'opposto e il libero. Il centrale di prima linea resta corto.",
  a2: 'Il palleggiatore alza da destra del centro, a circa un metro da rete, e gioca ogni secondo tocco.',
  a3: "Dopo la ricezione lo schiacciatore di prima linea attacca dal lato in cui riceve. In contrattacco attacca da posto 4, il centrale al centro, l'opposto da posto 2.",
  a4: 'Difesa: libero in posto 5, schiacciatore di seconda linea in posto 6 e profondo, palleggiatore o opposto in posto 1. Muro a due sulle bande; il terzo di prima linea si stacca da rete per il pallonetto.',
  a5: "Formazioni, posti e corsie si possono trascinare o cambiare, e restano salvati su questo dispositivo. Dove un giocatore segue soltanto l'azione, la lavagna lo dice.",
  h5: 'Tastiera',
  keys: "Freccia sinistra e destra scorrono l'azione, Spazio la avvia, freccia su e giù cambiano rotazione, W e L registrano lo scambio, U annulla."
};
