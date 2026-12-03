// All languages, and how a text is filled in. Plain code with no Solid import, so Node (unit tests, the
// browser suite) can format texts too. The page itself uses the typed translator `t` in ../text.ts.
import type { Lang } from '../../core.js';
import { en, type Catalog, type Key } from './en.ts';
import { it } from './it.ts';
import { fill } from './fill.ts';

export type { Catalog, Key };
export { fill };

export const catalogs: Record<Lang, Catalog> = { en, it };

/** One text in one language, outside Solid. Returns the key itself when there is no such text. */
export function format(lang: Lang, key: string, params?: Record<string, unknown>): string {
  const entry = (catalogs[lang] as Record<string, unknown>)[key];
  if (typeof entry === 'function') return entry(params);
  return typeof entry === 'string' ? fill(entry, params) : key;
}
