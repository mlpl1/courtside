// All languages, and how a text is filled in. Plain code with no Solid import, so Node (unit tests, the
// browser suite) can format texts too. The page itself uses the typed translator `t` in ../text.ts.
import type { Lang } from '../../core.js';
import type { Catalog, Flat, Key } from './types.ts';
import { en } from './en/index.ts';
import { it } from './it/index.ts';
import { fill } from './fill.ts';

export type { Catalog, Flat, Key };
export { fill };

/** Every language, flattened: each text under its dotted key ('rally.stage.pass'), and no entry for a group. */
export const catalogs: Record<Lang, Flat> = { en: flatten(en), it: flatten(it) };
/** Every language the board offers, in the order the language button cycles through them. */
export const LANGS = Object.keys(catalogs) as Lang[];
/** The Intl locale each language formats lists and numbers with. */
export const LOCALES: Record<Lang, string> = { en: 'en-GB', it: 'it-IT' };

function flatten(group: Catalog | object, path = '', out: Record<string, unknown> = {}): Flat {
  for (const [name, entry] of Object.entries(group)) {
    if (typeof entry === 'object') flatten(entry, path + name + '.', out);
    else out[path + name] = entry;
  }
  return out as Flat;
}

/** One text in one language, outside Solid. Returns the key itself when there is no such text. */
export function format(lang: Lang, key: string, params?: Record<string, unknown>): string {
  const entry = (catalogs[lang] as Record<string, unknown>)[key];
  if (typeof entry === 'function') return entry(params);
  return typeof entry === 'string' ? fill(entry, params) : key;
}
