// Rules sheet: what the board checks and why, the feet figure, tactical defaults, shortcuts, language.
import { t, lang } from '../text.ts';
import type { Key } from '../i18n/catalogs.ts';
import { setLang } from '../actions.ts';
import { SheetHead, Field, Seg } from './bits.tsx';

// Three pairs of feet: clear, level, fault. Front-row player in ink, back-row player in the state colour.
function FeetFigure() {
  const foot = (x: number, y: number, fill: string) => <rect x={x} y={y} width="9" height="24" rx="4" style={`fill:${fill}`} />;
  const panel = (ox: number, by: number, state: 'clear' | 'level' | 'fault', label: string) => {
    const col = { clear: 'var(--ok)', level: 'var(--level)', fault: 'var(--fault)' }[state];
    return (
      <g transform={`translate(${ox} 0)`}>
        {foot(34, 52, 'var(--court-line)')}
        {foot(52, 52, 'var(--court-line)')}
        {foot(72, by, col)}
        {foot(90, by, col)}
        <text x="66" y="136" text-anchor="middle" font-size="14" font-weight="700" style={`fill:${col}`}>
          {label}
        </text>
      </g>
    );
  };
  return (
    <svg class="feet-fig" viewBox="0 0 396 150" role="img" aria-label={t('rules.diagram')}>
      <rect x="0" y="10" width="396" height="6" style="fill:var(--net)" />
      <text x="8" y="34" font-size="12" font-weight="600" style="fill:var(--court-ink)">
        {t('court.label.net')}
      </text>
      {panel(0, 92, 'clear', t('verdict.badge.clear'))}
      {panel(132, 66, 'level', t('verdict.badge.level'))}
      {panel(264, 22, 'fault', t('verdict.badge.fault'))}
    </svg>
  );
}

export default function Rules() {
  const p = (k: Key) => <p>{t(k)}</p>;
  const ul = (ks: Key[]) => (
    <ul class="plain">
      {ks.map(k => (
        <li>{t(k)}</li>
      ))}
    </ul>
  );
  const h3 = (k: Key) => <h3>{t(k)}</h3>;
  return (
    <>
      <SheetHead title={t('rules.h1')} />
      {p('rules.p1')}
      {p('rules.p2')}
      <FeetFigure />
      {p('rules.p3')}
      {h3('rules.h2')}
      {p('rules.p4')}
      {p('rules.p5')}
      {h3('rules.h3')}
      {ul(['rules.l1', 'rules.l2', 'rules.l3', 'rules.l4'])}
      {h3('rules.h4')}
      {ul(['rules.a1', 'rules.a2', 'rules.a3', 'rules.a4', 'rules.a5'])}
      <div class="keys">
        {h3('rules.h5')}
        {p('rules.keys')}
      </div>
      <Field label={t('app.lang.label')}>
        <Seg act="lang" values={['it', 'en'] as const} label={l => t(`app.lang.${l}`)} on={l => lang() === l} pick={l => setLang(l)} />
      </Field>
    </>
  );
}
