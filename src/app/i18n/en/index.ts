// English texts: the source catalog, one file per part of the board. Each file holds one group, and a text's
// key is its path from there: `rally: { stage: { pass: 'Pass' } }` in rally.ts is read as t('rally.stage.pass').
// A name is either a text or a group, never both. Every other language must have exactly these groups and texts
// (see ../it/), so a missing or extra one fails the type check. Plain data with no Solid import: the Node tests
// and the browser suite read it as it is. Placeholders are written {name} and filled by fill(); a text with a
// count is a function that picks its plural form with plural(), and its parameters are typed.
import { app } from './app.ts';
import { player } from './player.ts';
import { court } from './court.ts';
import { rally } from './rally.ts';
import { verdict } from './verdict.ts';
import { score } from './score.ts';
import { team } from './team.ts';
import { quiz } from './quiz.ts';
import { rules } from './rules.ts';

export const en = { app, player, court, rally, verdict, score, team, quiz, rules };
