// Small building blocks shared by the sheets, styled with Tailwind utilities. They keep their nodes when the state
// changes, so focus stays put. Every class list is written out whole, so Tailwind finds each class in the source,
// and no two classes in one list set the same property (which one wins would depend on the stylesheet's order).
import { For, createEffect, createUniqueId } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { t, tf } from '../text.ts';
import { closeSheet } from '../actions.ts';

export function SheetHead(props: { title: string }) {
  return (
    <div class="mb-1 flex items-center justify-between gap-2">
      <h2 class="font-bold text-title leading-[1.2]">{props.title}</h2>
      <button
        type="button"
        class="-mt-1.5 -mr-2 size-11 flex-none rounded-md border-0 bg-transparent text-[22px] text-muted leading-none wide:hidden"
        data-act="close"
        aria-label={t('app.close')}
        onClick={closeSheet}
      >
        ×
      </button>
    </div>
  );
}
export const FIELD = 'mt-3.5 flex flex-col gap-[5px]';
export const FIELD_LABEL = 'font-semibold text-label text-muted';
export function Field(props: { label: string; children: JSX.Element }) {
  const id = createUniqueId();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> would need a <legend> and a reset of its default border, padding and min-width
    <div class={FIELD} role="group" aria-labelledby={id}>
      <span class={FIELD_LABEL} id={id}>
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
function choices<V>(props: Choice<V>, cls: string) {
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
  return (
    <div class="grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-[3px] rounded-md border border-line bg-panel-2 p-[3px]">
      {choices(
        props,
        'min-h-10 min-w-0 truncate rounded-sm border-0 bg-transparent px-2 py-0 font-semibold text-control text-muted aria-pressed:bg-ink aria-pressed:text-ink-fg'
      )}
    </div>
  );
}
export function Chips<V>(props: Choice<V>) {
  return (
    <div class="flex flex-wrap gap-1.5">
      {choices(
        props,
        'min-h-10.5 rounded-full border border-line bg-panel px-[13px] py-0 font-semibold text-control aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-ink-fg'
      )}
    </div>
  );
}
const BTN_SIZE = { normal: 'min-h-11 px-3.5 py-0 text-button', small: 'min-h-9.5 px-3 py-0 text-control' };
const BTN_LOOK = { plain: 'border-line bg-panel', primary: 'border-ink bg-ink text-ink-fg', danger: 'border-line bg-panel text-fault' };
export type BtnLook = keyof typeof BTN_LOOK;
export const btnClass = (look: BtnLook = 'plain', small = false): string =>
  `rounded-md border font-semibold ${BTN_SIZE[small ? 'small' : 'normal']} ${BTN_LOOK[look]}`;
export function Btn(props: { act: string; label: string; disabled?: boolean; look?: BtnLook; small?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      class={btnClass(props.look, props.small)}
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
