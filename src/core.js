'use strict';
// Node entry for the DOM-free core. The browser build inlines the same parts in the same order (see build.js).
const PARTS = ['rules', 'play', 'match', 'setup', 'i18n'];
const VB = {};
for (const p of PARTS) {
  let part;
  try { part = require('./core/' + p + '.js'); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && /core\//.test(e.message)) continue; throw e; }
  part(VB);
}
VB.PARTS = PARTS;
module.exports = VB;
