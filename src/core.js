// The DOM-free core: rules, rally scripts, match logic and setup codes (the texts live in src/app/i18n). Each part adds its functions to VB, in this order.
import rules from './core/rules.js';
import play from './core/play.js';
import plans from './core/plans.js';
import calls from './core/calls.js';
import match from './core/match.js';
import setup from './core/setup.js';

/** @type {import('./core.d.ts').CoreInternal} */
const VB = /** @type {any} */ ({}); // filled in by the parts below
const PARTS = { rules, play, plans, calls, match, setup };
for (const name in PARTS) PARTS[name](VB);
export default VB;
