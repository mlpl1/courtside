// Italian: texts for the whole page: title, tabs, buttons used everywhere, language names. Must match ../en/app.ts.
import type { Catalog } from '../types.ts';

export const app: Catalog['app'] = {
  title: 'Lavagna rotazioni',
  and: 'e',
  tab: { rally: 'Azione', score: 'Punti', team: 'Squadra', quiz: 'Quiz', rules: 'Regole' },
  close: 'Chiudi',
  cancel: 'Annulla',
  confirm: 'Tocca di nuovo per confermare',
  lang: { label: 'Lingua', en: 'English', it: 'Italiano' },
};
