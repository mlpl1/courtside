// Italian: the court: rotation and zone names, serve or receive, court labels. Must match ../en/court.ts.
import type { Catalog } from '../types.ts';

export const court: Catalog['court'] = {
  rotation: 'P{z}',
  zone: 'posto {z}',
  phase: { serve: 'battuta', recv: 'ricezione' },
  label: { them: 'Avversari', serveZone: 'Zona di servizio', bench: 'Panchina', net: 'Rete' },
  aria: {
    rotations: 'Rotazione',
    rotation: 'Rotazione {rot}: batte {server}',
    court: "Metà campo vista dall'alto, rete in alto",
  },
};
