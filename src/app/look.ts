// Tailwind class lists shared by more than one component. Each list is written out whole, so Tailwind finds every
// class in the source. Sizes are left to the caller: a size here and another there would set the same property twice.

// a square icon button (previous, next, undo); the caller adds its width and height
export const ICON_BTN = 'grid flex-none place-items-center rounded-md border border-line bg-panel p-0';
// the round, inked play button
export const PLAY_BTN = 'grid flex-none place-items-center rounded-full border border-ink bg-ink p-0 text-ink-fg';
// the 20px glyph inside an icon button. Lucide draws outlines; the media icons (previous, play, pause, next) are
// filled, as on any player's controls, while arrows such as undo stay outlines.
export const ICON = 'size-5';
export const ICON_FILLED = 'size-5 [&_*]:fill-current';
