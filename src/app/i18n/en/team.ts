// The Team sheet: names, settings, sharing and loading a setup. Keys start with `team.`; see ./index.ts.

export const team = {
  players: 'Players',
  nameFor: 'Name for {role}',
  me: { title: 'Who are you?', none: 'Nobody in particular', note: 'Your puck gets a ring, and the quiz asks about you first.' },
  libero: 'Play with a libero',
  liberoZone: 'The libero defends in',
  z5: 'Zone 5',
  z6: 'Zone 6',
  serve: {
    title: 'When we serve',
    free: 'Free: start on the defence spots',
    order: 'Free: start in rotation order, then switch',
    old: 'Pre-2025 rule: rotation order is checked'
  },
  plans: {
    title: 'Game plans',
    pick: 'Open plan',
    name: 'Plan name',
    unnamed: 'My plan',
    add: 'New plan (a copy)',
    remove: 'Delete this plan',
    changed: 'Changed {date}'
  },
  share: 'Share this setup',
  shareText: 'This code carries the names, settings, formations, spots and every game plan. Paste it in the team chat.',
  copy: 'Copy the code',
  copied: 'Copied',
  copyFail: 'Select the code and copy it by hand.',
  link: 'Put it in the link',
  linked: 'The page address now carries this setup. Copy the link from the browser or from Share.',
  load: 'Load a setup',
  paste: 'Paste a code or a link',
  loadBtn: 'Read the code',
  preview: '{names} names, {formations} formations, {spots} spots, {plans} game plans. Loading it replaces your setup.',
  replace: 'Replace my setup',
  loaded: 'Setup loaded.',
  resetAll: 'Reset names, formations, settings and this plan',
  error: {
    format: 'That is not a setup code.',
    version: 'This code comes from a newer board. Open that board to use it.',
    damaged: 'The code is incomplete or damaged. Copy it again from the start.'
  },
  fromLink: { found: 'This link carries a team setup.', load: 'Load it', ignore: 'Ignore' },
  storeOff: 'This browser does not keep data for this page. Use the setup code to save your work.'
};
