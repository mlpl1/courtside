// The DOM-free core: rules, rally scripts, match logic, setup codes and texts. Each part adds its functions to VB, in this order.
import rules from './core/rules.js';
import play from './core/play.js';
import match from './core/match.js';
import setup from './core/setup.js';
import i18n from './core/i18n.js';

const VB = {};
const PARTS = { rules, play, match, setup, i18n };
for (const name in PARTS) PARTS[name](VB);
VB.PARTS = Object.keys(PARTS);
export default VB;
