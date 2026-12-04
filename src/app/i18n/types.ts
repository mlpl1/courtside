// The types every catalog is checked against, all derived from the English one in ./en/.
import type { en } from './en/index.ts';

/** One text: a plain string, or a function for a text with a count. */
type Text = string | ((...args: never[]) => string);
/** "group.text" for every text in a catalog; a group on its own is not a key. */
type Paths<T, P extends string = ''> = { [K in keyof T & string]: T[K] extends Text ? `${P}${K}` : Paths<T[K], `${P}${K}.`> }[keyof T & string];
/** The entry a dotted key points to. */
type At<T, K extends string> = K extends keyof T ? T[K] : K extends `${infer G}.${infer R}` ? (G extends keyof T ? At<T[G], R> : never) : never;
/** The same groups and texts as T, with the same kind of entry and the same parameters for counted texts. */
type Shape<T> = { readonly [K in keyof T]: T[K] extends string ? string : T[K] extends (...args: infer A) => string ? (...args: A) => string : Shape<T[K]> };

/** Every text key, as t() takes it: 'rally.stage.pass', 'verdict.clear.all'. */
export type Key = Paths<typeof en>;
/** A catalog for one language, written nested like the English one. */
export type Catalog = Shape<typeof en>;
/** A catalog as the translator reads it: one entry per text, under its dotted key. */
export type Flat = { readonly [K in Key]: At<typeof en, K> };
