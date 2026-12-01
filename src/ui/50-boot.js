/* Start-up. Inside the Claude viewer the page keeps its state across a republish through the hot-reload hooks. */
function start(snapshot) {
  loadStore(snapshot);
  buildCourt();
  buildControls();
  rebuild();
  wireDrag();
  wireControls();
  renderAll();
  renderBanner();
  applyScale();
  checkHash();
  if (typeof ResizeObserver === 'function') new ResizeObserver(applyScale).observe($('courtWrap'));
  addEventListener('resize', applyScale);
  if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);
  onWide();
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  addEventListener('pagehide', saveNow);
  if (!storageOk) toast(t('store.off'), 5000);
}
const hot = window.claude && window.claude.hot;
try { if (hot && hot.snapshot) hot.snapshot(() => JSON.parse(JSON.stringify(store))); } catch (e) { /* outside the viewer */ }
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data ? hot.data : null);
