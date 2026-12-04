// Italian: the players: short codes and role names. Must match ../en/player.ts.
import type { Catalog } from '../types.ts';

export const player: Catalog['player'] = {
  code: { S: 'P', OH1: 'S1', MB1: 'C1', OPP: 'O', OH2: 'S2', MB2: 'C2', L: 'L' },
  role: {
    S: 'Palleggiatore',
    OH1: 'Schiacciatore 1',
    MB1: 'Centrale 1',
    OPP: 'Opposto',
    OH2: 'Schiacciatore 2',
    MB2: 'Centrale 2',
    L: 'Libero',
  },
};
