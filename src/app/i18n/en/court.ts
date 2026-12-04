// The court: rotation and zone names, serve or receive, court labels. Keys start with `court.`; see ./index.ts.

export const court = {
  rotation: 'S{z}',
  zone: 'zone {z}',
  phase: { serve: 'we serve', recv: 'we receive' },
  label: { them: 'Opponent', serveZone: 'Service zone', bench: 'Bench', net: 'Net' },
  aria: {
    rotations: 'Rotation',
    rotation: 'Rotation {rot}: {server} serves',
    court: 'Half court seen from above, net at the top',
  },
};
