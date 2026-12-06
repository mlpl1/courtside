// The colour of the browser's bars, and of an installed app's status bar: the page colour of the current scheme.
// One theme-color tag carries it, set here and kept in step with the scheme. Two tags with media="(prefers-color-
// scheme: …)" are what Chrome reads, but Firefox for Android takes the first one whatever the scheme (#33).
export function syncThemeColor(): void {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const set = () => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (bg) meta.setAttribute('content', bg);
  };
  set();
  if (typeof matchMedia === 'function') matchMedia('(prefers-color-scheme: dark)').addEventListener('change', set);
}
