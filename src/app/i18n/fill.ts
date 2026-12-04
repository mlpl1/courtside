// Filling texts in: {name} placeholders and plural forms. Plain code, shared by the catalogs and catalogs.ts.
import type { Lang } from '../../core.js';

/** Replaces each {name} with params.name; a placeholder without a value stays as it is. */
export function fill(template: string, params?: Record<string, unknown>): string {
  return params ? template.replace(/\{([a-zA-Z]+)\}/g, (all, k: string) => (params[k] === undefined ? all : String(params[k]))) : template;
}

const rules: Partial<Record<Lang, Intl.PluralRules>> = {};

/** Picks the form for `count` with the language's plural rules (Italian: 1 is "one", 0 is "other"), then fills it. */
export function plural(lang: Lang, count: number, forms: { one: string; other: string }, params: Record<string, unknown>): string {
  const pr = rules[lang] ?? new Intl.PluralRules(lang);
  rules[lang] = pr;
  return fill(pr.select(count) === 'one' ? forms.one : forms.other, params);
}
