// Type tests for the texts, checked by `tsc --noEmit` (npm test) and never run. Each @ts-expect-error
// line must fail to compile; if one compiles, tsc reports the unused directive and the test fails.
import { t } from '../../src/app/text.ts';
import { en } from '../../src/app/i18n/en.ts';
import type { Catalog } from '../../src/app/i18n/catalogs.ts';
import type { StageId, LogCode, ImportError, PairKind, Side, Scenario } from '../../src/core.js';

declare const stage: StageId, code: LogCode, error: ImportError, kind: PairKind, side: Side, scen: Scenario, anyText: string;

// keys that exist, also when built from typed parts
t('title');
t('v.clear.all', { n: 2 });
t('txt.over.base');
t(`stage.${stage}`);
t(`log.${code}`);
t(`err.${error}`);
t(`v.fault.${kind}`);
t(`txt.block.${side}`);
t(`scen.${scen}`);

// @ts-expect-error a key that does not exist
t('no.such.key');
// @ts-expect-error a key built from an untyped string
t(`stage.${anyText}`);

// @ts-expect-error a group is not a text
t('stage');

// @ts-expect-error a catalog that misses groups English has
export const missing: Catalog = { title: 'x' };
const { whistle: _, ...noWhistle } = en.stage;
// @ts-expect-error a catalog that misses a text inside a group
export const missingInGroup: Catalog = { ...en, stage: noWhistle };
// @ts-expect-error a catalog with a group English does not have
export const extra: Catalog = { ...en, nope: { a: 'x' } };
// @ts-expect-error a catalog with a text inside a group that English does not have
export const extraInGroup: Catalog = { ...en, stage: { ...en.stage, nope: 'x' } };
// @ts-expect-error a plain text where English counts
export const notCounted: Catalog = { ...en, v: { ...en.v, more: 'x' } };

// counted texts are functions, so their parameters are typed
t('v.more', { n: 2 });
// @ts-expect-error a counted text needs its count
t('v.more');
// @ts-expect-error the count is a number
t('quiz.score', { right: 'one', total: 3 });
