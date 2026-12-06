// Service worker: keeps the board working without a network, and lets it be installed as an app.
// The page is self-contained (scripts, styles and fonts are inlined), so the cache holds only the page, the manifest
// and the icons. Network first: online, every load asks the server again (with no-cache, so GitHub Pages' 10-minute
// max-age does not hold a new deploy back) and refreshes the cached copy. The cached copy is served when the network
// fails, or when it has not answered within WAIT ms: gym Wi-Fi that connects but carries nothing would otherwise
// leave the board blank. The answer that arrives late still refreshes the cache for the next load.
// Saved data lives in localStorage ('vrb3'), which a service worker cannot touch.
const CACHE = 'courtside-v1';
const PAGE = new URL('./', self.location).href; // the app has one page: every navigation is answered with this entry
const FILES = [PAGE, 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const WAIT = 3000;

self.addEventListener('install', event => {
  // the visit that installs this worker was not served by it, so the page is cached here, not on first use
  event.waitUntil(
    caches
      .open(CACHE)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // the board itself (./ or ./index.html, with any query) is kept under one entry; any other file opened in a tab
  // (the manifest, an icon) under its own URL, so it can never take the board's place
  const path = new URL(req.url).pathname,
    root = new URL(PAGE).pathname;
  const board = req.mode === 'navigate' && (path === root || path === root + 'index.html');
  event.respondWith(answer(event, req.url, board ? PAGE : req.url));
});

async function answer(event, url, key) {
  let saved = Promise.resolve();
  const network = fetch(url, { cache: 'no-cache' }).then(res => {
    if (res.ok) {
      const copy = res.clone();
      saved = caches.open(CACHE).then(cache => cache.put(key, copy));
    }
    return res;
  });
  event.waitUntil(
    network.then(
      () => saved,
      () => {}
    )
  ); // keeps the worker alive until a late answer is cached
  const first = await Promise.race([network.catch(() => null), new Promise(resolve => setTimeout(resolve, WAIT, 'slow'))]);
  if (first instanceof Response && first.ok) return first;
  const cached = await caches.match(key);
  if (cached) return cached;
  return first instanceof Response ? first : network; // nothing cached: the server's own answer, a late one, or the error
}
