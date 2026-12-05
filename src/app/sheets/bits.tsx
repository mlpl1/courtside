// Small building blocks shared by the sheets. They produce the same markup as the legacy board
// (class names, data-act/data-v, aria-pressed), and keep their nodes when the state changes, so focus stays put.
import { For, createEffect, createUniqueId } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { t, tf } from '../text.ts';
import { closeSheet } from '../actions.ts';

export function SheetHead(props: { title: string }) {
  return (
    <div class="sheet-head">
      <h2>{props.title}</h2>
      <button type="button" class="x" data-act="close" aria-label={t('app.close')} onClick={closeSheet}>
        ×
      </button>
    </div>
  );
}
export function Field(props: { label: string; children: JSX.Element }) {
  const id = createUniqueId();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> would need a <legend> and a reset of its default border, padding and min-width
    <div class="field" role="group" aria-labelledby={id}>
      <span class="flabel" id={id}>
        {props.label}
      </span>
      {props.children}
    </div>
  );
}
interface Choice<V> {
  act: string;
  values: readonly V[];
  label: (v: V) => string;
  on: (v: V) => boolean;
  pick: (v: V) => void;
  dv?: (v: V) => string;
}
function choices<V>(props: Choice<V>, cls?: string) {
  return (
    <For each={props.values}>
      {v => (
        <button
          type="button"
          class={cls}
          data-act={props.act}
          data-v={props.dv ? props.dv(v) : String(v)}
          aria-pressed={tf(props.on(v))}
          onClick={() => props.pick(v)}
        >
          {props.label(v)}
        </button>
      )}
    </For>
  );
}
export function Seg<V>(props: Choice<V>) {
  return <div class="seg">{choices(props)}</div>;
}
export function Chips<V>(props: Choice<V>) {
  return <div class="chips">{choices(props, 'chip')}</div>;
}
export function Btn(props: { act: string; label: string; disabled?: boolean; cls?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      class={'btn ' + (props.cls || '')}
      data-act={props.act}
      disabled={!!props.disabled}
      onClick={() => {
        if (!props.disabled) props.onClick();
      }}
    >
      {props.label}
    </button>
  );
}
export function Toggle(props: { act: string; label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" class="tog" data-act={props.act} aria-pressed={tf(props.on)} onClick={props.onClick}>
      <span class="sw"></span>
      <span>{props.label}</span>
    </button>
  );
}

// Keeps a text field showing `value` without fighting the user: it only writes while the field is not being edited.
// When the user leaves the field it writes once more, because the stored value may be a cleaned copy of what was
// typed (a name loses its outer spaces) and, having already changed, will not run the effect again.
export function syncValue(el: HTMLInputElement | HTMLTextAreaElement, value: () => string): void {
  createEffect(value, v => {
    if (el.value !== v && document.activeElement !== el) el.value = v;
  });
  el.addEventListener('blur', () => {
    const v = value();
    if (el.value !== v) el.value = v;
  });
}
