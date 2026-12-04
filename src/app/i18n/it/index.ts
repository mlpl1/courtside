// Italian texts, one file per part of the board like ../en/. Typed as a Catalog, so it must have every English
// group and text and no other.
import type { Catalog } from '../types.ts';
import { app } from './app.ts';
import { player } from './player.ts';
import { court } from './court.ts';
import { rally } from './rally.ts';
import { verdict } from './verdict.ts';
import { score } from './score.ts';
import { team } from './team.ts';
import { quiz } from './quiz.ts';
import { rules } from './rules.ts';

export const it: Catalog = { app, player, court, rally, verdict, score, team, quiz, rules };
